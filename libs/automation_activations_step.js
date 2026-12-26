const ollamaLibrary = require('ollama');
const ollama = ollamaLibrary.default || ollamaLibrary;
const { Activation, ActivationLog, Client, sequelize } = require('../Models/model');
const GraphQLData = require('./graphql_data');

const PAGE_SIZE = 4000;
const FIVE_DAYS_MS = 5 * 24 * 60 * 60 * 1000;
const graphQLData = new GraphQLData();

// Demande au modèle local une explication brève fondée uniquement sur la description de l'étape.
async function generateExplanation(stepDescription, reason) {
  const response = await ollama.chat({
    model: process.env.OLLAMA_MODEL || 'llama3.2',
    messages: [{
      role: 'user',
      content: `Rédige en français une seule phrase courte (250 caractères maximum) pour expliquer ${reason} pendant cette étape d'activation. Appuie-toi uniquement sur la description, sans inventer de fait. Description : ${stepDescription}`
    }],
    stream: false
  });
  const explanation = response.message.content.trim().replace(/^['"“”]+|['"“”]+$/g, '');
  if (!explanation) throw new Error('Ollama returned an empty explanation.');
  return explanation.slice(0, 250);
}

// Une activation est retraitée si elle n'a pas encore de journal, si sa date est invalide,
// ou si au moins cinq jours se sont écoulés depuis son dernier journal.
function isDue(lastLog) {
  if (!lastLog) return true;
  const lastProcessedAt = new Date(lastLog.created_at).getTime();
  return Number.isNaN(lastProcessedAt) || Date.now() - lastProcessedAt >= FIVE_DAYS_MS;
}

// Calcule le prochain état de l'activation, puis enregistre l'activation et son journal
// dans une seule transaction afin de garder ces deux informations cohérentes.
async function processActivation(activation, stepOptions, activeStatus) {
  const step = activation.activationStepOption;
  if (!step || !Number.isInteger(Number(step.step_order))) {
    throw new Error(`Activation ${activation.id} has no valid current step.`);
  }

  // Le tirage entre 1 et 10 simule les différents résultats possibles de l'étape.
  const draw = Math.floor(Math.random() * 10) + 1;
  let nextStatus = 'en cours';
  let logStatus = 'OK';
  let commentary = null;
  let nextStepId = activation.activation_step_option_id;

  if (draw === 6) {
    // Blocage : l'étape reste la même et l'activation reste en cours.
    commentary = await generateExplanation(step.description, 'un blocage');
    logStatus = 'KO';
  } else if (draw === 7) {
    // Annulation demandée par le client.
    commentary = 'Annulation demandée par le client.';
    nextStatus = 'annulée';
    logStatus = 'KO';
  } else if (draw === 9) {
    // Annulation technique accompagnée d'une explication générée à partir de l'étape.
    commentary = `Annulation technique : ${await generateExplanation(step.description, 'une annulation technique')}`.slice(0, 250);
    nextStatus = 'annulée';
    logStatus = 'KO';
  } else if (Number(step.step_order) === 2) {
    // À l'étape 2, l'activation attend un rendez-vous et passe au statut KO.
    const appointmentUrl = process.env.RENDEZVOUS_URL;
    if (!appointmentUrl) throw new Error('RENDEZVOUS_URL is required for activation step 2.');
    commentary = `KO - En attente de prise de rendez-vous : ${appointmentUrl}`;
    if (commentary.length > 250) throw new Error('RENDEZVOUS_URL must fit in the activation commentary field (250 characters).');
    nextStatus = 'KO';
    logStatus = 'KO';
  } else if (Number(step.step_order) === 4) {
    // L'étape 4 est considérée comme la dernière : l'activation peut être terminée.
    nextStatus = 'terminée';
  } else {
    // Pour les autres étapes, cherche la prochaine étape dans l'ordre numérique.
    const nextStep = stepOptions.find(option => Number(option.step_order) > Number(step.step_order));
    if (nextStep) {
      nextStepId = nextStep.id;
      commentary = `Étape ${step.step_order} validée; passage à l'étape ${nextStep.step_order}.`;
    } else {
      nextStatus = 'terminée';
    }
  }

  return sequelize.transaction(async transaction => {
    // Le client ne devient actif que si l'étape 4 se termine normalement.
    if (Number(step.step_order) === 4 && draw !== 6 && draw !== 7 && draw !== 9) {
      if (!activeStatus) throw new Error('Client status "actif" was not found.');
    }

    // La clause where vérifie que l'enregistrement n'a pas changé depuis sa lecture
    // (statut, étape et updated_at) : cela évite d'écraser un traitement concurrent.
    const [updatedCount] = await Activation.update({
      status: nextStatus,
      activation_step_option_id: nextStepId,
      commentary
    }, {
      where: {
        id: activation.id,
        status: 'en cours',
        activation_step_option_id: activation.activation_step_option_id,
        updated_at: activation.updated_at
      },
      transaction
    });
    // Zéro ligne modifiée signifie que l'activation a changé entre-temps; on ne crée
    // donc pas de journal qui décrirait une mise à jour non effectuée.
    if (!updatedCount) return false;

    if (Number(step.step_order) === 4 && draw !== 6 && draw !== 7 && draw !== 9) {
      await Client.update(
        { status_id: activeStatus.id },
        { where: { id: activation.client_id }, transaction }
      );
    }

    await ActivationLog.create({
      activation_id: activation.id,
      status: logStatus,
      commentary
    }, { transaction });
    return true;
  });
}

async function runAutomation() {
  // Charge les étapes et statuts une fois pour toute l'exécution, puis trie les étapes.
  const {
    activationStepOptions = [],
    clientStatuses = []
  } = await graphQLData.getReferenceData();
  const stepOptions = activationStepOptions.sort((left, right) => left.step_order - right.step_order);
  const activeStatus = clientStatuses.find(clientStatus => clientStatus.status === 'actif');
  let offset = 0;
  let processed = 0;

  while (true) {
    // Les pages sont demandées avec le statut « en cours »; le filtre ci-dessous
    // garde une protection supplémentaire avant le traitement.
    const page = await graphQLData.getActivationsPage(offset, PAGE_SIZE);
    const inProgress = page.filter(activation => activation.status === 'en cours');

    for (const activation of inProgress) {
      try {
        // Ignore les activations dont le délai de cinq jours n'est pas encore écoulé.
        if (!isDue(activation.latestActivationLog)) continue;
        if (await processActivation(activation, stepOptions, activeStatus)) processed += 1;
      } catch (error) {
        console.error(`Activation ${activation.id} could not be processed:`, error.message);
      }
    }

    console.log(`Activation page ${offset / PAGE_SIZE + 1} processed (${inProgress.length} in progress).`);
    // Une page plus petite que la taille demandée indique qu'il n'y en a plus à lire.
    if (page.length < PAGE_SIZE) break;
    offset += PAGE_SIZE;
  }

  console.log(`Activation automation finished (${processed} eligible activations).`);
}

// Point d'entrée exposé aux autres modules (par exemple un cron ou le fichier principal).
module.exports = { runAutomation };
