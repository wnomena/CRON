const express = require('express');
const app = express();
const {sequelize} = require("./Models/model")
const axios = require('axios');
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

    GetAllDataFromGraphQL()

//Une fonction recursive qui va s'executer tous les jours à minuit heures locale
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
    scheduleDailyAtMidnight(() => {
      console.log('Running cron job...');
      // Place your cron job logic here
    });

  })
  .catch(err => {
    console.error('Unable to connect to the database:', err);
  });

app.listen(port, () => {
  console.log(`Server is running on http://localhost:${port}`);
}); 


//Une fonction recursive qui va s'executer tous les jours à minuit heures locale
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
    scheduleDailyAtMidnight(() => {
      console.log('Running cron job...');
      // Place your cron job logic here
    });

  })
  .catch(err => {
    console.error('Unable to connect to the database:', err);
  });

app.listen(port, () => {
  console.log(`Server is running on http://localhost:${port}`);
});
