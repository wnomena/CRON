const axios = require('axios');

const REFERENCE_DATA_QUERY = `
  query ActivationReferenceData {
    activationStepOptions { id step_order }
    clientStatuses { id status }
  }
`;

const ACTIVATIONS_QUERY = `
  query Activations($limit: Int!, $offset: Int!, $status: String!) {
    activations(limit: $limit, offset: $offset, status: $status) {
      id
      client_id
      status
      activation_step_option_id
      updated_at
      activationStepOption {
        id
        step_order
        description
      }
      latestActivationLog {
        id
        status
        created_at
      }
    }
  }
`;

class GraphQLData {
  constructor(url = process.env.GraphQL_URL) {
    this.url = url;
  }

  async request(query, variables = {}) {
    const url = this.url || process.env.GraphQL_URL;
    if (!url) throw new Error('GraphQL_URL is not defined.');
    const response = await axios.post(
      url,
      { query, variables },
      { timeout: 60000 }
    );
    if (response.data.errors?.length) {
      throw new Error(response.data.errors.map(error => error.message).join('; '));
    }
    return response.data.data;
  }

  async getReferenceData() {
    return this.request(REFERENCE_DATA_QUERY);
  }

  async getActivationsPage(offset, limit) {
    const data = await this.request(ACTIVATIONS_QUERY, { limit, offset, status: 'en cours' });
    return data.activations;
  }
}

module.exports = GraphQLData;