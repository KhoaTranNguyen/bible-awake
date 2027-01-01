import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import {
  clearSavedCognitoSession,
  getValidCognitoSession,
  handleCognitoCallback,
  isAwsConfigured,
  signInWithCognitoGoogle,
  signOutCognito,
} from '../lib/awsAuth';
import { ApiError, awsApi, isAwsApiConfigured } from '../lib/apiClient';
import {
  flushProgressSyncNow,
  hydrateStudyStateFromItems,
  startProgressSync,
  stopProgressSync,
} from '../lib/progressSync';
import { useTeamStore } from '../store/useTeamStore';
import { useAdminStore } from '../store/useAdminStore';
import { useAppStore } from '../store/useAppStore';

export type AppUserRole = 'admin' | 'mod' | 'learner';

const LOCAL_AUTH_KEY = 'bible-awake-local-session';
const PREVIEW_AS_LEARNER_KEY = 'bible-awake-admin-preview-learner';
const LAST_USER_EMAIL_KEY = 'bible-awake-last-user-email';
const ADMIN_STUDIO_STORAGE_KEY = 'bible-awake-admin-studio-state-v1';

interface AuthContextValue {
  loading: boolean;
  isAuthenticated: boolean;
  email: string | null;
  name: string | null;
  role: AppUserRole | null;
  isStaff: boolean;
  adminPreviewAsLearner: boolean;
  toggleAdminPreviewAsLearner: () => void;
  signInGoogle: () => Promise<void>;
  signInLocal: (memberId: string | 'learner') => void;
  signOut: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [loading, setLoading] = useState(true);
  const [email, setEmail] = useState<string | null>(null);
  const [name, setName] = useState<string | null>(null);
  const [role, setRole] = useState<AppUserRole | null>(null);
  const [adminPreviewAsLearner, setAdminPreviewAsLearner] = useState<boolean>(() => {
    try {
      return sessionStorage.getItem(PREVIEW_AS_LEARNER_KEY) === '1';
    } catch {
      return false;
    }
  });
  const { members, signInAs } = useTeamStore();
  const progressSyncCleanupRef = useRef<(() => void) | null>(null);

  const resetClientSessionState = () => {
    progressSyncCleanupRef.current?.();
    progressSyncCleanupRef.current = null;
    stopProgressSync();
    useAppStore.getState().resetUserData();
    useAdminStore.getState().resetAll();
    setAdminPreviewAsLearner(false);
    try {
      localStorage.removeItem(ADMIN_STUDIO_STORAGE_KEY);
      sessionStorage.removeItem(PREVIEW_AS_LEARNER_KEY);
    } catch {
      // ignore storage errors
    }
  };

  const toggleAdminPreviewAsLearner = () => {
    setAdminPreviewAsLearner((prev) => {
      const next = !prev;
      try {
        sessionStorage.setItem(PREVIEW_AS_LEARNER_KEY, next ? '1' : '0');
      } catch {
        // ignore storage errors
      }
      return next;
    });
  };

  useEffect(() => {
    let active = true;

    async function bootstrap() {
      if (isAwsConfigured) {
        try {
          const session = (await handleCognitoCallback()) ?? (await getValidCognitoSession());
          if (!active) return;

          if (session?.email) {
            const normalizedEmail = session.email.trim().toLowerCase();
            try {
              const lastEmail = localStorage.getItem(LAST_USER_EMAIL_KEY);
              if (lastEmail && lastEmail !== normalizedEmail) {
                resetClientSessionState();
              }
              localStorage.setItem(LAST_USER_EMAIL_KEY, normalizedEmail);
            } catch {
              // ignore storage errors
            }
            setEmail(normalizedEmail);
            if (isAwsApiConfigured) {
              try {
                const me = await awsApi.getMe();
                if (!active) return;
                setRole(me.role);
                setName(me.name ?? session.email.split('@')[0]);
                useAppStore.getState().updateProfile({
                  displayName: me.name ?? session.email.split('@')[0],
                  email: normalizedEmail,
                });

                // Bootstrap lightweight PROFILE + STUDY_STATE from DynamoDB (lazy-load DRAFT#/SUBMISSION# per lesson)
                try {
                  const progRes = await awsApi.getProgress('bootstrap');
                  if (!active) return;
                  const items = (progRes.items ?? []) as Record<string, unknown>[];
                  hydrateStudyStateFromItems(items);
                  progressSyncCleanupRef.current?.();
                  progressSyncCleanupRef.current = startProgressSync(normalizedEmail);
                  const savedProfile = items.find(
                    (it) => it.itemKey === 'PROFILE',
                  );
                  if (savedProfile && savedProfile.onboardingCompleted === true) {
                    const lastNameStr = String(savedProfile.lastName ?? '').trim();
                    const firstNameStr = String(savedProfile.firstName ?? '').trim();
                    const fullName = `${lastNameStr} ${firstNameStr}`.trim();
                    const savedName =
                      fullName ||
                      (typeof savedProfile.displayName === 'string' && savedProfile.displayName.trim()
                        ? savedProfile.displayName.trim()
                        : me.name ?? session.email.split('@')[0]);
                    setName(savedName);
                    useAppStore.getState().updateProfile({
                      lastName: lastNameStr,
                      firstName: firstNameStr,
                      birthday: String(savedProfile.birthday ?? ''),
                      youthGroup: (savedProfile.youthGroup as '' | 'A' | 'B' | 'C' | 'D') ?? '',
                      bio:
                        typeof savedProfile.bio === 'string'
                          ? savedProfile.bio
                          : useAppStore.getState().profile.bio,
                      outfit:
                        savedProfile.outfit === 'sage' ||
                        savedProfile.outfit === 'bronze' ||
                        savedProfile.outfit === 'indigo' ||
                        savedProfile.outfit === 'linen'
                          ? savedProfile.outfit
                          : useAppStore.getState().profile.outfit,
                      displayName: savedName,
                      characterName: savedName,
                      onboardingCompleted: true,
                    });
                  } else if (me.role !== 'admin') {
                    useAppStore.getState().updateProfile({ onboardingCompleted: false });
                  }
                } catch {
                  // Leave local onboarding flag as fallback if progress check fails
                }

                // Hydrate shared ownerGroupEmails (stage === 0) + global Stage Intro Cards (stage >= 1)
                awsApi
                  .listStages()
                  .then((stageRes) => {
                    const list = (stageRes.stages ?? []) as Record<string, unknown>[];
                    const cfg = list.find(
                      (s) => Number(s.stage) === 0 && s.type === 'owner_groups',
                    );
                    if (cfg?.mapping && typeof cfg.mapping === 'object') {
                      useAdminStore
                        .getState()
                        .replaceOwnerGroupEmails(cfg.mapping as Record<string, string>);
                    }
                    const intros: Record<
                      number,
                      { title?: string; summary?: string; verse?: string; startDate?: string; endDate?: string }
                    > = {};
                    for (const s of list) {
                      const stageNum = Number(s.stage);
                      if (stageNum >= 1 && s.stageIntro && typeof s.stageIntro === 'object') {
                        const raw = s.stageIntro as Record<string, unknown>;
                        intros[stageNum] = {
                          title: typeof raw.title === 'string' ? raw.title : '',
                          summary: typeof raw.summary === 'string' ? raw.summary : '',
                          verse: typeof raw.verse === 'string' ? raw.verse : '',
                          startDate: typeof raw.startDate === 'string' ? raw.startDate : '',
                          endDate: typeof raw.endDate === 'string' ? raw.endDate : '',
                        };
                      }
                    }
                    if (Object.keys(intros).length > 0) {
                      useAdminStore.getState().hydrateStageIntros(intros);
                    }
                  })
                  .catch(() => {});
              } catch (err) {
                // Only clear Cognito session on 401/403 so transient network/5xx errors don't sign users out
                if (!active) return;
                const status = err instanceof ApiError ? err.status : 0;
                if (status === 401 || status === 403) {
                  clearSavedCognitoSession();
                  setEmail(null);
                  setRole(null);
                  setName(null);
                }
              }
            } else {
              setRole('learner');
              setName(session.email.split('@')[0]);
            }
          }
        } catch {
          // Stay signed out on callback failure
        } finally {
          if (active) setLoading(false);
        }
        return;
      }

      // Local dev mode (no AWS env vars configured yet)
      try {
        const localRaw = sessionStorage.getItem(LOCAL_AUTH_KEY);
        if (localRaw === 'learner') {
          setEmail('hocvien@gmail.com');
          setName('Học viên');
          setRole('learner');
        } else if (localRaw) {
          const found = members.find((m) => m.id === localRaw);
          if (found) {
            setEmail(found.email);
            setName(found.name);
            setRole(found.role);
            signInAs(found.id);
          }
        }
      } catch {
        // ignore storage errors
      } finally {
        if (active) setLoading(false);
      }
    }

    bootstrap();
    return () => {
      active = false;
      progressSyncCleanupRef.current?.();
      progressSyncCleanupRef.current = null;
      stopProgressSync();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const signInGoogle = async () => {
    const redirectUri = `${window.location.origin}/`;
    await signInWithCognitoGoogle(redirectUri);
  };

  const signInLocal = (target: string | 'learner') => {
    if (target === 'learner') {
      sessionStorage.setItem(LOCAL_AUTH_KEY, 'learner');
      setEmail('hocvien@gmail.com');
      setName('Học viên');
      setRole('learner');
      useAppStore.getState().updateProfile({
        characterName: 'Bé Lữ Khách',
        displayName: 'Học viên',
        email: 'hocvien@gmail.com',
        bio: 'Học viên · Hành trình BibleAwake',
      });
      return;
    }
    const found = members.find((m) => m.id === target);
    if (!found) return;
    sessionStorage.setItem(LOCAL_AUTH_KEY, found.id);
    signInAs(found.id);
    setEmail(found.email);
    setName(found.name);
    setRole(found.role);
  };

  const signOut = () => {
    flushProgressSyncNow();
    resetClientSessionState();
    try {
      localStorage.removeItem(LAST_USER_EMAIL_KEY);
    } catch {
      // ignore storage errors
    }
    if (isAwsConfigured) {
      setLoading(true);
      signOutCognito();
      return;
    }
    sessionStorage.removeItem(LOCAL_AUTH_KEY);
    setEmail(null);
    setName(null);
    setRole(null);
  };

  const isAuthenticated = Boolean(email && role);
  const isStaff = role === 'admin' || role === 'mod';

  return (
    <AuthContext.Provider
      value={{
        loading,
        isAuthenticated,
        email,
        name,
        role,
        isStaff,
        adminPreviewAsLearner,
        toggleAdminPreviewAsLearner,
        signInGoogle,
        signInLocal,
        signOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}
