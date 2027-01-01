import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { awsApi, isAwsApiConfigured } from './apiClient';

export const YOUTH_GROUP_KEYS = ['A', 'B', 'C', 'D'] as const;
export type YouthGroupKey = (typeof YOUTH_GROUP_KEYS)[number];

export const DEFAULT_YOUTH_GROUP_NAMES: Record<YouthGroupKey, string> = {
  A: 'Nhóm A',
  B: 'Nhóm B',
  C: 'Nhóm C',
  D: 'Nhóm D',
};

function sanitizeGroupNames(
  input: Partial<Record<YouthGroupKey, unknown>> | null | undefined,
): Record<YouthGroupKey, string> {
  const next = { ...DEFAULT_YOUTH_GROUP_NAMES };
  if (!input || typeof input !== 'object') return next;
  for (const key of YOUTH_GROUP_KEYS) {
    const val = input[key];
    if (typeof val === 'string' && val.trim()) {
      next[key] = val.trim().slice(0, 40);
    }
  }
  return next;
}

interface YouthGroupState {
  names: Record<YouthGroupKey, string>;
  hydrated: boolean;
  setNames: (partial: Partial<Record<YouthGroupKey, string>>) => void;
  resetNames: () => void;
  hydrateFromRemote: (force?: boolean) => Promise<void>;
}

let inflightHydrate: Promise<void> | null = null;

export const useYouthGroupStore = create<YouthGroupState>()(
  persist(
    (set, get) => ({
      names: { ...DEFAULT_YOUTH_GROUP_NAMES },
      hydrated: false,
      setNames: (partial) =>
        set((s) => ({
          names: sanitizeGroupNames({ ...s.names, ...partial }),
        })),
      resetNames: () => set({ names: { ...DEFAULT_YOUTH_GROUP_NAMES } }),
      hydrateFromRemote: async (force = false) => {
        if (!isAwsApiConfigured) return;
        if (get().hydrated && !force) return;
        if (inflightHydrate && !force) return inflightHydrate;
        inflightHydrate = awsApi
          .getYouthGroups()
          .then((res) => {
            if (res.groups) {
              set({ names: sanitizeGroupNames(res.groups), hydrated: true });
            } else {
              set({ hydrated: true });
            }
          })
          .catch(() => {
            // Keep cached/default labels seamlessly
          })
          .finally(() => {
            inflightHydrate = null;
          });
        return inflightHydrate;
      },
    }),
    {
      name: 'bible-awake-youth-groups-v1',
      partialize: (s) => ({ names: s.names }),
    },
  ),
);

export function formatYouthGroupLabel(
  group: string | undefined,
  names: Record<YouthGroupKey, string>,
): string {
  if (!group) return '';
  if (group === 'A' || group === 'B' || group === 'C' || group === 'D') {
    return names[group] || DEFAULT_YOUTH_GROUP_NAMES[group];
  }
  return `Nhóm ${group}`;
}
