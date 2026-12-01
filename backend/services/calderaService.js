const axios = require('axios');
const config = require('../config/caldera');

async function safeRequest(fn) {
  try { return await fn(); }
  catch (e) { return { error: e.code === 'ECONNREFUSED' ? 'CALDERA offline' : e.message }; }
}

module.exports = {
  async getAgents() {
    return safeRequest(() =>
      axios.get(`${config.url}/api/v2/agents`, { headers: config.headers, timeout: 5000 }).then(r => r.data)
    );
  },
  async getAdversaries() {
    return safeRequest(() =>
      axios.get(`${config.url}/api/v2/adversaries`, { headers: config.headers, timeout: 5000 }).then(r => r.data)
    );
  },
  async getAbilities() {
    return safeRequest(() =>
      axios.get(`${config.url}/api/v2/abilities`, { headers: config.headers, timeout: 5000 }).then(r => r.data)
    );
  },
  async createOperation(params) {
    return safeRequest(() =>
      axios.post(`${config.url}/api/v2/operations`, params, { headers: config.headers, timeout: 10000 }).then(r => r.data)
    );
  },
  async getOperation(id) {
    return safeRequest(() =>
      axios.get(`${config.url}/api/v2/operations/${id}`, { headers: config.headers, timeout: 5000 }).then(r => r.data)
    );
  },
  async getOperationResults(id) {
    return safeRequest(() =>
      axios.get(`${config.url}/api/v2/operations/${id}/links`, { headers: config.headers, timeout: 5000 }).then(r => r.data)
    );
  },
};
