const ollamaLibrary = require('ollama');
const ollama = ollamaLibrary.default || ollamaLibrary;
const { Termination, TerminationLog, sequelize } = require('../Models/model');
const GraphQLData = require('./graphql_data');

const PAGE_SIZE = 4000;
const FIRST_AUTOMATED_STEP = 2;
const FIVE_DAYS_MS = 5 * 24 * 60 * 60 * 1000;
const graphQLData = new GraphQLData();

async function generateExplanation(stepDescription, reason) {
	const response = await ollama.chat({
		model: process.env.OLLAMA_MODEL || 'llama3.2',
		messages: [{
			role: 'user',
			content: `Rédige en français une seule phrase courte (250 caractères maximum) pour expliquer ${reason} pendant cette étape de résiliation. Appuie-toi uniquement sur la description, sans inventer de fait. Description : ${stepDescription}`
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

async function processTermination(termination, stepOptions) {
	const step = termination.stepOption;
	if (!step || !Number.isInteger(Number(step.step_order))) {
		throw new Error(`Termination ${termination.id} has no valid current step.`);
	}
	if (Number(step.step_order) < FIRST_AUTOMATED_STEP) return false;

	const draw = Math.floor(Math.random() * 10) + 1;
	let nextStatus = 'en cours';
	let logStatus = 'OK';
	let commentary = null;
	let nextStepId = termination.termination_step_option_id;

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
		const [updatedCount] = await Termination.update({
			status: nextStatus,
			termination_step_option_id: nextStepId,
			comments: commentary
		}, {
			where: {
				id: termination.id,
				status: 'en cours',
				termination_step_option_id: termination.termination_step_option_id,
				updated_at: termination.updated_at
			},
			transaction
		});
		if (!updatedCount) return false;

		await TerminationLog.create({
			termination_id: termination.id,
			status: logStatus,
			commentary
		}, { transaction });
		return true;
	});
}

async function runTerminationAutomation() {
	const { terminationStepOptions = [] } = await graphQLData.getReferenceData();
	const stepOptions = terminationStepOptions.sort((left, right) => left.step_order - right.step_order);
	let offset = 0;
	let processed = 0;

	while (true) {
		const page = await graphQLData.getTerminationsPage(offset, PAGE_SIZE);
		for (const termination of page) {
			try {
				if (Number(termination.stepOption?.step_order) < FIRST_AUTOMATED_STEP) continue;
				if (!isDue(termination.latestTerminationLog)) continue;
				if (await processTermination(termination, stepOptions)) processed += 1;
			} catch (error) {
				console.error(`Termination ${termination.id} could not be processed:`, error.message);
			}
		}

		console.log(`Termination page ${offset / PAGE_SIZE + 1} processed (${page.length} in progress).`);
		if (page.length < PAGE_SIZE) break;
		offset += PAGE_SIZE;
	}

	console.log(`Termination automation finished (${processed} eligible terminations).`);
}

module.exports = { runTerminationAutomation };
