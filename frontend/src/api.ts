import type {
  AnalyticsOverview,
  AssignmentRecord,
  DashboardStats,
  LessonRecord,
  PaginatedResponse,
  PaymentRecord,
  SubjectRecord,
  SubmissionRecord,
  TopicRecord,
  UserRecord,
} from './types'

const defaultApiBase = typeof window !== 'undefined' && window.location.port === '5173'
  ? 'http://127.0.0.1:8000/api'
  : '/api'

const API_BASE = import.meta.env.VITE_API_URL ?? defaultApiBase

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${API_BASE}${path}`, {
    headers: {
      'Content-Type': 'application/json',
      ...(init?.headers ?? {}),
    },
    ...init,
  })

  if (!response.ok) {
    const text = await response.text()
    throw new Error(text || `HTTP ${response.status}`)
  }

  if (response.status === 204) {
    return undefined as T
  }

  return response.json() as Promise<T>
}

export const api = {
  dashboard: () => request<DashboardStats>('/dashboard'),
  analyticsOverview: (params: string) => request<AnalyticsOverview>(`/analytics/overview${params}`),
  users: (params: string) => request<PaginatedResponse<UserRecord>>(`/users${params}`),
  subjects: (params: string) => request<PaginatedResponse<SubjectRecord>>(`/subjects${params}`),
  topics: (params: string) => request<PaginatedResponse<TopicRecord>>(`/topics${params}`),
  lessons: (params: string) => request<PaginatedResponse<LessonRecord>>(`/lessons${params}`),
  assignments: (params: string) => request<PaginatedResponse<AssignmentRecord>>(`/assignments${params}`),
  submissions: (params: string) => request<PaginatedResponse<SubmissionRecord>>(`/submissions${params}`),
  payments: (params: string) => request<PaginatedResponse<PaymentRecord>>(`/payments${params}`),

  create: <T>(resource: string, payload: unknown) =>
    request<T>(`/${resource}`, { method: 'POST', body: JSON.stringify(payload) }),
  update: <T>(resource: string, id: number, payload: unknown) =>
    request<T>(`/${resource}/${id}`, { method: 'PUT', body: JSON.stringify(payload) }),
  remove: (resource: string, id: number) =>
    request<{ message: string }>(`/${resource}/${id}`, { method: 'DELETE' }),
}
