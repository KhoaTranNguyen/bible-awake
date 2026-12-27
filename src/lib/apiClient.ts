import { getSavedCognitoSession } from './awsAuth';

const apiBaseUrl = (import.meta.env.VITE_API_URL as string | undefined)?.replace(/\/+$/, '') ?? '';

export const isAwsApiConfigured = Boolean(apiBaseUrl && !apiBaseUrl.includes('YOUR_API_ID'));

async function apiRequest<T>(path: string, init: RequestInit = {}): Promise<T> {
  const session = getSavedCognitoSession();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((init.headers as Record<string, string>) ?? {}),
  };
  if (session?.idToken) {
    headers.Authorization = `Bearer ${session.idToken}`;
  }

  const res = await fetch(`${apiBaseUrl}${path}`, { ...init, headers });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error((data as { error?: string }).error || `API error (${res.status})`);
  }
  return data as T;
}

export const awsApi = {
  getMe: () => apiRequest<{ email: string; role: 'admin' | 'mod' | 'learner'; name?: string; permissions: Record<string, boolean> | null }>('/api/me'),
  updateMe: (payload: { name?: string; outfit?: string }) =>
    apiRequest('/api/me', { method: 'PATCH', body: JSON.stringify(payload) }),
  listTeam: () => apiRequest<{ members: unknown[] }>('/api/team'),
  addMod: (payload: { name: string; email: string; outfit?: string }) =>
    apiRequest('/api/team', { method: 'POST', body: JSON.stringify(payload) }),
  updateMember: (email: string, payload: Record<string, unknown>) =>
    apiRequest(`/api/team/${encodeURIComponent(email)}`, { method: 'PATCH', body: JSON.stringify(payload) }),
  deleteMember: (email: string) =>
    apiRequest(`/api/team/${encodeURIComponent(email)}`, { method: 'DELETE' }),
  listLessons: () => apiRequest<{ lessons: unknown[] }>('/api/lessons'),
  saveLesson: (id: string, payload: Record<string, unknown>) =>
    apiRequest(`/api/lessons/${encodeURIComponent(id)}`, { method: 'PUT', body: JSON.stringify(payload) }),
  listStages: () => apiRequest<{ stages: unknown[] }>('/api/stages'),
  saveStage: (stage: number, payload: Record<string, unknown>) =>
    apiRequest(`/api/stages/${stage}`, { method: 'PUT', body: JSON.stringify(payload) }),
  getProgress: () => apiRequest<{ items: unknown[] }>('/api/progress'),
  saveProgress: (payload: Record<string, unknown>) =>
    apiRequest('/api/progress', { method: 'PUT', body: JSON.stringify(payload) }),
};
