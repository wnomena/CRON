const ollamaLibrary = require('ollama');
const ollama = ollamaLibrary.default || ollamaLibrary;
const { Moving, MovingLog, sequelize } = require('../Models/model');
const GraphQLData = require('./graphql_data');

const PAGE_SIZE = 4000;
const FIVE_DAYS_MS = 5 * 24 * 60 * 60 * 1000;
const graphQLData = new GraphQLData();

async function generateExplanation(stepDescription, reason) {
	const response = await ollama.chat({
		model: process.env.OLLAMA_MODEL || 'llama3.2',
		messages: [{
			role: 'user',
			content: `Rédige en français une seule phrase courte (250 caractères maximum) pour expliquer ${reason} pendant cette étape de déménagement. Appuie-toi uniquement sur la description, sans inventer de fait. Description : ${stepDescription}`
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

async function processMoving(moving, stepOptions) {
	const step = moving.currentStepOption;
	if (!step || !Number.isInteger(Number(step.step_order))) {
		throw new Error(`Moving ${moving.id} has no valid current step.`);
	}

	const draw = Math.floor(Math.random() * 10) + 1;
	let nextStatus = 'en cours';
	let logStatus = 'OK';
	let commentary = null;
	let nextStepId = moving.current_step_option_id;

	if (draw === 6) {
		commentary = await generateExplanation(step.description, 'un blocage');
		logStatus = 'KO';
	} else if (draw === 7) {
		commentary = 'Annulation demandée par le client.';
		nextStatus = 'annulé';
		logStatus = 'KO';
	} else if (draw === 9) {
		commentary = `Annulation technique : ${await generateExplanation(step.description, 'une annulation technique')}`.slice(0, 250);
		nextStatus = 'annulé';
		logStatus = 'KO';
	} else if (Number(step.step_order) === 2) {
		const appointmentUrl = process.env.MOVING_RENDEZVOUS_URL || process.env.RENDEZVOUS_URL;
		if (!appointmentUrl) throw new Error('MOVING_RENDEZVOUS_URL or RENDEZVOUS_URL is required for moving step 2.');
		commentary = `KO - En attente de prise de rendez-vous : ${appointmentUrl}`;
		if (commentary.length > 250) throw new Error('The moving appointment URL and commentary must fit in 250 characters.');
		logStatus = 'KO';
	} else if (Number(step.step_order) === 4) {
		nextStatus = 'terminé';
	} else {
		const nextStep = stepOptions.find(option => Number(option.step_order) > Number(step.step_order));
		if (nextStep) {
			nextStepId = nextStep.id;
			commentary = `Étape ${step.step_order} validée; passage à l'étape ${nextStep.step_order}.`;
		} else {
			nextStatus = 'terminé';
		}
	}

	return sequelize.transaction(async transaction => {
		const [updatedCount] = await Moving.update({
			status: nextStatus,
			current_step_option_id: nextStepId,
			notes: commentary
		}, {
			where: {
				id: moving.id,
				status: 'en cours',
				current_step_option_id: moving.current_step_option_id,
				updated_at: moving.updated_at
			},
			transaction
		});
		if (!updatedCount) return false;

		await MovingLog.create({
			moving_id: moving.id,
			status: logStatus,
			commentary
		}, { transaction });
		return true;
	});
}

async function runMovingAutomation() {
	const { movingStepOptions = [] } = await graphQLData.getReferenceData();
	const stepOptions = movingStepOptions.sort((left, right) => left.step_order - right.step_order);
	let offset = 0;
	let processed = 0;

	while (true) {
		const page = await graphQLData.getMovingsPage(offset, PAGE_SIZE);
		for (const moving of page) {
			try {
				if (!isDue(moving.latestMovingLog)) continue;
				if (await processMoving(moving, stepOptions)) processed += 1;
			} catch (error) {
				console.error(`Moving ${moving.id} could not be processed:`, error.message);
			}
		}

		console.log(`Moving page ${offset / PAGE_SIZE + 1} processed (${page.length} in progress).`);
		if (page.length < PAGE_SIZE) break;
		offset += PAGE_SIZE;
	}

	console.log(`Moving automation finished (${processed} eligible movings).`);
}

module.exports = { runMovingAutomation };
