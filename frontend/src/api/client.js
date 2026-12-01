import axios from 'axios'

const api = axios.create({
  baseURL: 'http://localhost:3001/api',
  headers: { 'X-API-Key': 'platform_secret_key_2024' },
  timeout: 10000,
})

api.interceptors.response.use(
  r => r,
  err => {
    if (err.code === 'ERR_NETWORK') {
      console.warn('Backend offline')
    }
    return Promise.reject(err)
  }
)

export default api
