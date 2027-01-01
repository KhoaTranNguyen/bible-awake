import { getValidCognitoSession } from './awsAuth';

const apiBaseUrl = (import.meta.env.VITE_API_URL as string | undefined)?.replace(/\/+$/, '') ?? '';

export const isAwsApiConfigured = Boolean(apiBaseUrl && !apiBaseUrl.includes('YOUR_API_ID'));

export class ApiError extends Error {
  status: number;
  code?: string;
  current?: unknown;
  constructor(message: string, status: number, code?: string, current?: unknown) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.current = current;
  }
}

async function apiRequest<T>(path: string, init: RequestInit = {}): Promise<T> {
  if (!isAwsApiConfigured) {
    throw new ApiError('VITE_API_URL chưa được cấu hình.', 0);
  }
  const session = await getValidCognitoSession();
  const headers: Record<string, string> = {
    ...((init.headers as Record<string, string>) ?? {}),
  };
  if (init.body !== undefined && !headers['Content-Type']) {
    headers['Content-Type'] = 'application/json';
  }
  if (session?.idToken) {
    headers.Authorization = `Bearer ${session.idToken}`;
  }

  const res = await fetch(`${apiBaseUrl}${path}`, { ...init, headers });
  const data = (await res.json().catch(() => ({}))) as {
    error?: string;
    code?: string;
    current?: unknown;
  };
  if (!res.ok) {
    throw new ApiError(
      data.error || `API error (${res.status})`,
      res.status,
      data.code,
      data.current,
    );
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
  listAdminLessons: () => apiRequest<{ lessons: unknown[] }>('/api/admin/lessons'),
  seedLessons: (lessons: Record<string, unknown>[]) =>
    apiRequest<{ inserted: number; skipped: number }>('/api/admin/lessons/seed', {
      method: 'POST',
      body: JSON.stringify({ lessons }),
    }),
  saveLesson: (id: string, payload: Record<string, unknown>) =>
    apiRequest(`/api/lessons/${encodeURIComponent(id)}`, { method: 'PUT', body: JSON.stringify(payload) }),
  deleteLesson: (id: string) =>
    apiRequest<{ deleted: boolean; id: string }>(`/api/lessons/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),
  listStages: () => apiRequest<{ stages: unknown[] }>('/api/stages'),
  saveStage: (stage: number, payload: Record<string, unknown>) =>
    apiRequest(`/api/stages/${stage}`, { method: 'PUT', body: JSON.stringify(payload) }),
  getProgress: (scope?: 'bootstrap' | 'reflections') =>
    apiRequest<{ items: unknown[] }>(scope ? `/api/progress?scope=${scope}` : '/api/progress'),
  getLessonProgressItems: (params: { lessonId?: string; chapterId?: string; videoId?: string }) => {
    const qs = new URLSearchParams({ scope: 'lesson' });
    if (params.lessonId) qs.set('lessonId', params.lessonId);
    if (params.chapterId) qs.set('chapterId', params.chapterId);
    if (params.videoId) qs.set('videoId', params.videoId);
    return apiRequest<{ items: unknown[] }>(`/api/progress?${qs.toString()}`);
  },
  saveProgress: (payload: Record<string, unknown>) =>
    apiRequest('/api/progress', { method: 'PUT', body: JSON.stringify(payload) }),
  listLearners: () =>
    apiRequest<{
      learners: {
        email: string;
        displayName: string;
        lastName: string;
        firstName: string;
        birthday: string;
        youthGroup: string;
        role: 'admin' | 'mod' | 'learner';
        onboardingCompleted: boolean;
        completedLessons: number;
        progressCount: number;
        lastActiveAt: string | null;
      }[];
    }>('/api/learners'),
  updateLearner: (
    email: string,
    payload: {
      lastName: string;
      firstName: string;
      birthday: string;
      youthGroup: string;
      onboardingCompleted?: boolean;
    },
  ) =>
    apiRequest<{
      email: string;
      lastName: string;
      firstName: string;
      displayName: string;
      birthday: string;
      youthGroup: string;
      onboardingCompleted: boolean;
      updatedAt: string;
    }>(`/api/learners/${encodeURIComponent(email)}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  deleteLearner: (email: string) =>
    apiRequest<{
      deleted: string;
      progressDeleted: number;
      cognitoDeleted: number;
    }>(`/api/learners/${encodeURIComponent(email)}`, {
      method: 'DELETE',
    }),
  getLandingConfig: () =>
    apiRequest<{ config: unknown | null; updatedAt: string | null; updatedBy: string | null }>('/api/site/landing'),
  saveLandingConfig: (payload: unknown) =>
    apiRequest<{ config: unknown; updatedAt: string; updatedBy: string }>('/api/admin/site/landing', {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  getYouthGroups: () =>
    apiRequest<{
      groups: Partial<Record<'A' | 'B' | 'C' | 'D', string>> | null;
      updatedAt: string | null;
    }>('/api/site/groups'),
  saveYouthGroups: (groups: Record<'A' | 'B' | 'C' | 'D', string>) =>
    apiRequest<{
      groups: Record<'A' | 'B' | 'C' | 'D', string>;
      updatedAt: string;
    }>('/api/admin/site/groups', {
      method: 'PUT',
      body: JSON.stringify({ groups }),
    }),
};
