import api from './client'

export const getDatasetOverview = () => api.get('/dataset/overview')
export const startDatasetSession = (data) => api.post('/dataset/sessions/start', data)
export const stopDatasetSession = (sessionId) => api.post(`/dataset/sessions/${sessionId}/stop`)
export const saveNormalSession = (sessionId) => api.post(`/dataset/sessions/${sessionId}/save`)
export const getOperationBreakdown = (operationId, refresh = false) =>
  api.get(`/dataset/operations/${operationId}/breakdown`, { params: { refresh } })
export const saveOperationDataset = (operationId) =>
  api.post(`/dataset/operations/${operationId}/save`)
export const updateLogLabel = (logId, data) =>
  api.patch(`/dataset/logs/${logId}/label`, data)
