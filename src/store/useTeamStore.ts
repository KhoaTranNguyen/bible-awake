import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { OutfitId } from '../types';
import { useAppStore } from './useAppStore';

export type TeamRole = 'admin' | 'mod';

export interface ModPermissions {
  canAddLessons: boolean;
  canEditInfoAndSchedule: boolean;
  canEditVideo: boolean;
  canEditQuestions: boolean;
  canViewLearners?: boolean;
}

export interface TeamMember {
  id: string;
  name: string;
  email: string;
  role: TeamRole;
  outfit: OutfitId;
  permissions: ModPermissions;
  addedAt: number;
}

const OUTFIT_CYCLE: OutfitId[] = ['bronze', 'sage', 'indigo', 'linen'];

export const ADMIN_FULL_PERMISSIONS: ModPermissions = {
  canAddLessons: true,
  canEditInfoAndSchedule: true,
  canEditVideo: true,
  canEditQuestions: true,
  canViewLearners: true,
};

export const DEFAULT_MOD_PERMISSIONS: ModPermissions = {
  canAddLessons: false,
  canEditInfoAndSchedule: false,
  canEditVideo: false,
  canEditQuestions: true,
  canViewLearners: false,
};

const SEEDED_MEMBERS: TeamMember[] = [
  {
    id: 'member-thao',
    name: 'Thảo',
    email: 'thao@gmail.com',
    role: 'admin',
    outfit: 'bronze',
    permissions: { ...ADMIN_FULL_PERMISSIONS },
    addedAt: 1,
  },
  {
    id: 'member-quan',
    name: 'Quân',
    email: 'quan@gmail.com',
    role: 'mod',
    outfit: 'sage',
    permissions: { ...DEFAULT_MOD_PERMISSIONS },
    addedAt: 2,
  },
  {
    id: 'member-khoa',
    name: 'Khoa',
    email: 'khoa@gmail.com',
    role: 'mod',
    outfit: 'indigo',
    permissions: { ...DEFAULT_MOD_PERMISSIONS },
    addedAt: 3,
  },
  {
    id: 'member-giao',
    name: 'Giao',
    email: 'giao@gmail.com',
    role: 'mod',
    outfit: 'linen',
    permissions: { ...DEFAULT_MOD_PERMISSIONS },
    addedAt: 4,
  },
];

interface TeamState {
  members: TeamMember[];
  currentMemberId: string;
  signInAs: (memberId: string) => void;
  addMod: (name: string, email: string) => { ok: boolean; error?: string };
  removeMember: (memberId: string) => { ok: boolean; error?: string };
  togglePermission: (memberId: string, key: keyof ModPermissions) => void;
  grantAdmin: (memberId: string) => void;
  transferAdmin: (targetMemberId: string) => void;
}

export const useTeamStore = create<TeamState>()(
  persist(
    (set, get) => ({
      members: SEEDED_MEMBERS,
      currentMemberId: 'member-thao',

      signInAs: (memberId) => {
        const member = get().members.find((m) => m.id === memberId);
        if (!member) return;
        set({ currentMemberId: memberId });
        useAppStore.getState().updateProfile({
          characterName: member.name,
          displayName: member.name,
          email: member.email,
          outfit: member.outfit ?? 'bronze',
          bio:
            member.role === 'admin'
              ? 'Admin · Quản lý lộ trình BibleAwake'
              : 'Mod · Biên soạn bài học BibleAwake',
        });
      },

      addMod: (name, email) => {
        const cleanName = name.trim();
        const cleanEmail = email.trim().toLowerCase();
        if (!cleanName) return { ok: false, error: 'Vui lòng nhập tên thành viên.' };
        if (!/^[^\s@]+@gmail\.com$/i.test(cleanEmail)) {
          return { ok: false, error: 'Chỉ chấp nhận địa chỉ Gmail (@gmail.com).' };
        }
        if (get().members.some((m) => m.email.toLowerCase() === cleanEmail)) {
          return { ok: false, error: 'Email Gmail này đã có trong nhóm.' };
        }

        const nextOutfit = OUTFIT_CYCLE[get().members.length % OUTFIT_CYCLE.length];
        const created: TeamMember = {
          id: `member-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          name: cleanName,
          email: cleanEmail,
          role: 'mod',
          outfit: nextOutfit,
          permissions: { ...DEFAULT_MOD_PERMISSIONS },
          addedAt: Date.now(),
        };
        set((state) => ({ members: [...state.members, created] }));
        return { ok: true };
      },

      removeMember: (memberId) => {
        const state = get();
        const target = state.members.find((m) => m.id === memberId);
        if (!target) return { ok: false, error: 'Không tìm thấy thành viên.' };
        if (target.id === state.currentMemberId) {
          return { ok: false, error: 'Không thể tự xóa tài khoản đang đăng nhập.' };
        }
        if (target.role === 'admin') {
          const adminCount = state.members.filter((m) => m.role === 'admin').length;
          if (adminCount <= 1) {
            return { ok: false, error: 'Phải còn ít nhất 1 Admin.' };
          }
        }
        set({ members: state.members.filter((m) => m.id !== memberId) });
        return { ok: true };
      },

      togglePermission: (memberId, key) =>
        set((state) => ({
          members: state.members.map((m) =>
            m.id === memberId && m.role === 'mod'
              ? {
                  ...m,
                  permissions: {
                    ...m.permissions,
                    [key]: !m.permissions[key],
                  },
                }
              : m,
          ),
        })),

      grantAdmin: (memberId) =>
        set((state) => ({
          members: state.members.map((m) =>
            m.id === memberId
              ? { ...m, role: 'admin', permissions: { ...ADMIN_FULL_PERMISSIONS } }
              : m,
          ),
        })),

      transferAdmin: (targetMemberId) =>
        set((state) => ({
          members: state.members.map((m) => {
            if (m.id === targetMemberId) {
              return { ...m, role: 'admin', permissions: { ...ADMIN_FULL_PERMISSIONS } };
            }
            if (m.id === state.currentMemberId) {
              return { ...m, role: 'mod', permissions: { ...DEFAULT_MOD_PERMISSIONS } };
            }
            return m;
          }),
        })),
    }),
    { name: 'bible-study-team-v1' },
  ),
);

export function getEffectivePermissions(member: TeamMember): ModPermissions {
  return member.role === 'admin' ? ADMIN_FULL_PERMISSIONS : member.permissions;
}
