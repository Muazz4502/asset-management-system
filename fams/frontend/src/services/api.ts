import axios from 'axios'

const api = axios.create({ baseURL: '/api' })

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('fams_token')
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

api.interceptors.response.use(
  (r) => r,
  (err) => {
    if (err.response?.status === 401) {
      localStorage.removeItem('fams_token')
      localStorage.removeItem('fams_user')
      window.location.href = '/login'
    }
    return Promise.reject(err)
  }
)

export default api

// ── Auth ──────────────────────────────────────────────────────────────────────
export const authApi = {
  login: (email: string, password: string) => {
    const form = new FormData()
    form.append('username', email)
    form.append('password', password)
    return api.post('/auth/token', form)
  },
  me: () => api.get('/auth/me'),
  register: (data: object) => api.post('/auth/register', data),
}

// ── Assets ────────────────────────────────────────────────────────────────────
export const assetsApi = {
  list: (params?: object) => api.get('/assets', { params }),
  get: (id: number) => api.get(`/assets/${id}`),
  create: (data: object) => api.post('/assets', data),
  update: (id: number, data: object) => api.put(`/assets/${id}`, data),
  capitalize: (id: number, capitalization_date: string) =>
    api.post(`/assets/${id}/capitalize`, { capitalization_date }),
  qr: (id: number) => api.get(`/assets/${id}/qr`),
  depreciationRecords: (id: number) => api.get(`/assets/${id}/depreciation-records`),
  assignments: (id: number) => api.get(`/assets/${id}/assignments`),
  maintenance: (id: number) => api.get(`/assets/${id}/maintenance`),
  addMaintenance: (id: number, data: object) => api.post(`/assets/${id}/maintenance`, data),
}

// ── Entities ──────────────────────────────────────────────────────────────────
export const entitiesApi = {
  list: () => api.get('/entities'),
  get: (id: number) => api.get(`/entities/${id}`),
  create: (data: object) => api.post('/entities', data),
  update: (id: number, data: object) => api.put(`/entities/${id}`, data),
  categories: () => api.get('/entities/categories/all'),
  createCategory: (data: object) => api.post('/entities/categories', data),
}

// ── Depreciation ──────────────────────────────────────────────────────────────
export const depreciationApi = {
  listRuns: (params?: object) => api.get('/depreciation/runs', { params }),
  getRun: (id: number) => api.get(`/depreciation/runs/${id}`),
  createRun: (data: object) => api.post('/depreciation/runs', data),
  approveRun: (id: number) => api.post(`/depreciation/runs/${id}/approve`),
  rejectRun: (id: number) => api.post(`/depreciation/runs/${id}/reject`),
}

// ── Employees ─────────────────────────────────────────────────────────────────
export const employeesApi = {
  list: (params?: object) => api.get('/employees', { params }),
  get: (id: number) => api.get(`/employees/${id}`),
  create: (data: object) => api.post('/employees', data),
  assets: (id: number) => api.get(`/employees/${id}/assets`),
  assign: (data: object) => api.post('/employees/assignments', data),
  return: (assignmentId: number) =>
    api.post(`/employees/assignments/${assignmentId}/return`),
}

// ── Reports ───────────────────────────────────────────────────────────────────
export const reportsApi = {
  dashboard: (params?: object) => api.get('/reports/dashboard', { params }),
  farDownload: (entity_id: number, fy_year: number) =>
    api.get('/reports/far/download', {
      params: { entity_id, fy_year },
      responseType: 'blob',
    }),
  depreciationSchedule: (params: object) =>
    api.get('/reports/depreciation-schedule', { params }),
}
