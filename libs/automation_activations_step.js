const ollamaLibrary = require('ollama');
const ollama = ollamaLibrary.default || ollamaLibrary;
const { Activation, ActivationLog, Client, sequelize } = require('../Models/model');
const GraphQLData = require('./graphql_data');

const PAGE_SIZE = 4000;
const FIVE_DAYS_MS = 5 * 24 * 60 * 60 * 1000;
const graphQLData = new GraphQLData();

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

function isDue(lastLog) {
  if (!lastLog) return true;
  const lastProcessedAt = new Date(lastLog.created_at).getTime();
  return Number.isNaN(lastProcessedAt) || Date.now() - lastProcessedAt >= FIVE_DAYS_MS;
}

async function processActivation(activation, stepOptions, activeStatus) {
  const step = activation.activationStepOption;
  if (!step || !Number.isInteger(Number(step.step_order))) {
    throw new Error(`Activation ${activation.id} has no valid current step.`);
  }

  const draw = Math.floor(Math.random() * 10) + 1;
  let nextStatus = 'en cours';
  let logStatus = 'OK';
  let commentary = null;
  let nextStepId = activation.activation_step_option_id;

  if (draw === 6) {
    commentary = await generateExplanation(step.description, 'un blocage');
    logStatus = 'KO';
  } else if (draw === 7) {
    commentary = 'Annulation demandée par le client.';
    nextStatus = 'annulée';
    logStatus = 'KO';
  } else if (draw === 9) {
    commentary = `Annulation technique : ${await generateExplanation(step.description, 'une annulation technique')}`.slice(0, 250);
    nextStatus = 'annulée';
    logStatus = 'KO';
  } else if (Number(step.step_order) === 2) {
    const appointmentUrl = process.env.RENDEZVOUS_URL;
    if (!appointmentUrl) throw new Error('RENDEZVOUS_URL is required for activation step 2.');
    commentary = `KO - En attente de prise de rendez-vous : ${appointmentUrl}`;
    if (commentary.length > 250) throw new Error('RENDEZVOUS_URL must fit in the activation commentary field (250 characters).');
    nextStatus = 'KO';
    logStatus = 'KO';
  } else if (Number(step.step_order) === 4) {
    nextStatus = 'terminée';
  } else {
    const nextStep = stepOptions.find(option => Number(option.step_order) > Number(step.step_order));
    if (nextStep) {
      nextStepId = nextStep.id;
      commentary = `Étape ${step.step_order} validée; passage à l'étape ${nextStep.step_order}.`;
    } else {
      nextStatus = 'terminée';
    }
  }

  return sequelize.transaction(async transaction => {
    if (Number(step.step_order) === 4 && draw !== 6 && draw !== 7 && draw !== 9) {
      if (!activeStatus) throw new Error('Client status "actif" was not found.');
    }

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
  const {
    activationStepOptions = [],
    clientStatuses = []
  } = await graphQLData.getReferenceData();
  const stepOptions = activationStepOptions.sort((left, right) => left.step_order - right.step_order);
  const activeStatus = clientStatuses.find(clientStatus => clientStatus.status === 'actif');
  let offset = 0;
  let processed = 0;

  while (true) {
    const page = await graphQLData.getActivationsPage(offset, PAGE_SIZE);
    const inProgress = page.filter(activation => activation.status === 'en cours');

    for (const activation of inProgress) {
      try {
        if (!isDue(activation.latestActivationLog)) continue;
        if (await processActivation(activation, stepOptions, activeStatus)) processed += 1;
      } catch (error) {
        console.error(`Activation ${activation.id} could not be processed:`, error.message);
      }
    }

    console.log(`Activation page ${offset / PAGE_SIZE + 1} processed (${inProgress.length} in progress).`);
    if (page.length < PAGE_SIZE) break;
    offset += PAGE_SIZE;
  }

  console.log(`Activation automation finished (${processed} eligible activations).`);
}

module.exports = { runAutomation };