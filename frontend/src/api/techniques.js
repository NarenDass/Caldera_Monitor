import api from './client'
export const getTechniques = (params) => api.get('/techniques', { params })
export const getTechnique = (id) => api.get(`/techniques/${id}`)
export const updateTargetStatus = (id, hostname, data) => api.patch(`/techniques/${id}/targets/${hostname}`, data)
export const getStats = () => api.get('/stats')
