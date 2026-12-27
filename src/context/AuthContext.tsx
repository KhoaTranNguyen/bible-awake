import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import {
  getSavedCognitoSession,
  handleCognitoCallback,
  isAwsConfigured,
  signInWithCognitoGoogle,
  signOutCognito,
} from '../lib/awsAuth';
import { awsApi, isAwsApiConfigured } from '../lib/apiClient';
import { useTeamStore } from '../store/useTeamStore';
import { useAppStore } from '../store/useAppStore';

export type AppUserRole = 'admin' | 'mod' | 'learner';

const LOCAL_AUTH_KEY = 'bible-awake-local-session';

interface AuthContextValue {
  loading: boolean;
  isAuthenticated: boolean;
  email: string | null;
  name: string | null;
  role: AppUserRole | null;
  isStaff: boolean;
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
  const { members, signInAs } = useTeamStore();

  useEffect(() => {
    let active = true;

    async function bootstrap() {
      if (isAwsConfigured) {
        try {
          const session = (await handleCognitoCallback()) ?? getSavedCognitoSession();
          if (!active) return;

          if (session?.email) {
            setEmail(session.email);
            if (isAwsApiConfigured) {
              try {
                const me = await awsApi.getMe();
                if (!active) return;
                setRole(me.role);
                setName(me.name ?? session.email.split('@')[0]);
                useAppStore.getState().updateProfile({
                  displayName: me.name ?? session.email.split('@')[0],
                  email: session.email,
                });
              } catch {
                // Default safely to least-privilege learner if /api/me fails
                if (!active) return;
                setRole('learner');
                setName(session.email.split('@')[0]);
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
    if (isAwsConfigured) {
      signOutCognito();
      setEmail(null);
      setName(null);
      setRole(null);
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
