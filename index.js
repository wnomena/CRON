const express = require('express');
const app = express();
const {sequelize} = require("./Models/model")
const axios = require('axios');
const { runAutomation } = require('./libs/automation_activations_step');
const { runMovingAutomation } = require('./libs/automation_moving_step');
const { runTerminationAutomation } = require('./libs/automation_termination_step');
const port = 3000;



function GetAllDataFromGraphQL() {
    console.log('est ce que ça fonctionne ?')
  const graphqlUrl = process.env.GraphQL_URL;
  if (!graphqlUrl) {
    console.error('GraphQL_URL is not defined.');
    return;
  }

  const query = `{
    clients {
      id
      status_id
      clientStatus {
        id
        status
      }
      paiement_date
    }
  }`;
  axios.post(graphqlUrl, { query })
    .then(response => {
      console.log('Data from GraphQL:', response.data);
      // You can process the data here or store it in your database
    })
    .catch(error => {
      console.error('Error fetching data from GraphQL:', error.response?.data || error.message);
    });
}   

GetAllDataFromGraphQL();

async function generateInvoices() {
  try {
    console.log('Running invoice generation procedure...');
    await sequelize.query('CALL generer_factures_clients()');
    console.log('Invoice generation procedure completed.');
  } catch (error) {
    console.error('Invoice generation procedure failed:', error);
  }
}

// Run once per day at local midnight.
function scheduleDailyAtMidnight(job) {
  const now = new Date();
    const nextMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 0, 0, 0);
    const timeUntilNextMidnight = nextMidnight - now;
    console.log(`Time until next midnight: ${timeUntilNextMidnight} ms`);
    setTimeout(() => {
      job();
      scheduleDailyAtMidnight(job); // Schedule the next run
    }, timeUntilNextMidnight); 

}
sequelize.authenticate()
  .then(() => {
    console.log('Connection has been established successfully.');
    scheduleDailyAtMidnight(async () => {
      await generateInvoices();
      try {
        await runAutomation();
      } catch (error) {
        console.error('Activation automation failed:', error);
      }
      try {
        await runMovingAutomation();
      } catch (error) {
        console.error('Moving automation failed:', error);
      }
      try {
        await runTerminationAutomation();
      } catch (error) {
        console.error('Termination automation failed:', error);
      }
    });
  })
  .catch(err => {
    console.error('Unable to connect to the database:', err);
  });

app.listen(port, () => {
  console.log(`Server is running on http://localhost:${port}`);
});
