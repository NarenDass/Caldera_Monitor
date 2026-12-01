import api from './client'

export const getTargets = () => api.get('/targets')
export const getTarget = (id) => api.get(`/targets/${id}`)
export const createTarget = (data) => api.post('/targets', data)
export const updateTarget = (id, data) => api.put(`/targets/${id}`, data)
export const deleteTarget = (id) => api.delete(`/targets/${id}`)
export const testTargetConnection = (id) => api.post(`/targets/${id}/test-connection`)
export const syncTargetLogs = (id) => api.post(`/targets/${id}/sync-logs`)
export const getTargetDeployScript = (id) => api.get(`/targets/${id}/deploy-script`)
