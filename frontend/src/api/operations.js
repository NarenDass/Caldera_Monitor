import api from './client'
export const getOperations = (sync = false) => api.get('/operations', { params: sync ? { sync: true } : {} })
export const createOperation = (data) => api.post('/operations', data)
export const getOperation = (id) => api.get(`/operations/${id}`)
export const correlateOperation = (id) => api.post(`/operations/${id}/correlate`)
