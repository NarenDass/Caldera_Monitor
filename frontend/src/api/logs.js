import api from './client'
export const getLogFiles = (path) => api.get('/logs/files', { params: { path } })
export const getLogContent = (filePath) => api.get('/logs/files/content', { params: { path: filePath } })
export const getLogEvents = (params) => api.get('/logs/events', { params })
export const exportLogs = (params) => api.get('/logs/export', { params, responseType: 'blob' })
