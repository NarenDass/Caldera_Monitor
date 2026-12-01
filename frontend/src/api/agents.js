import api from './client'
export const getAgents = () => api.get('/agents')
export const getAdversaries = () => api.get('/agents/adversaries')
