import { useEffect, useState } from 'react';
import { LogIn, LogOut } from 'lucide-react';
import type { Session } from '@supabase/supabase-js';
import {
  isSupabaseConfigured,
  signInWithGoogle,
  signOutGoogle,
  supabase,
} from '../lib/supabase';
import { useTeamStore } from '../store/useTeamStore';

interface GoogleAuthButtonProps {
  onAccountChanged?: (memberId: string) => void;
}

/**
 * Dual-mode Auth control:
 * - Production (when .env.local has Supabase credentials): real Google OAuth Sign-In / Sign-Out.
 * - Local dev (no credentials yet): clean account switcher dropdown for testing Thảo / Quân / Khoa / Giao.
 */
export function GoogleAuthButton({ onAccountChanged }: GoogleAuthButtonProps) {
  const { members, currentMemberId, signInAs } = useTeamStore();
  const currentUser = members.find((m) => m.id === currentMemberId) ?? members[0];
  const [session, setSession] = useState<Session | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!supabase) return;
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data: sub } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
    });
    return () => sub.subscription.unsubscribe();
  }, []);

  if (isSupabaseConfigured) {
    if (session?.user?.email) {
      return (
        <div className="flex items-center gap-1.5">
          <span
            className="text-[11px] font-mono-ref px-2.5 py-1 rounded-full border hidden sm:inline-flex"
            style={{
              backgroundColor: 'var(--bg-panel)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-primary)',
            }}
          >
            {session.user.email}
          </span>
          <button
            type="button"
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              try {
                await signOutGoogle();
              } finally {
                setBusy(false);
              }
            }}
            className="inline-flex items-center gap-1 text-[11px] font-medium px-2.5 py-1 rounded-full border cursor-pointer hover:opacity-80"
            style={{
              backgroundColor: 'var(--bg-card)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-muted)',
            }}
          >
            <LogOut size={11} />
            Đăng xuất
          </button>
        </div>
      );
    }

    return (
      <button
        type="button"
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          try {
            await signInWithGoogle();
          } finally {
            setBusy(false);
          }
        }}
        className="tactile-btn inline-flex items-center gap-1.5 text-[11.5px] font-semibold px-3 py-1.5 rounded-full cursor-pointer whitespace-nowrap"
      >
        <LogIn size={12} />
        Đăng nhập Google
      </button>
    );
  }

  // Local prototype fallback before .env.local is configured
  return (
    <select
      value={currentUser.id}
      onChange={(e) => {
        signInAs(e.target.value);
        onAccountChanged?.(e.target.value);
      }}
      aria-label="Chuyển tài khoản mô phỏng Gmail"
      title="Chế độ local — cấu hình .env.local để bật Google OAuth thật"
      className="text-[11px] font-medium px-2.5 py-1 rounded-full border outline-none cursor-pointer"
      style={{
        backgroundColor:
          currentUser.role === 'admin' ? 'var(--accent-soft)' : 'var(--bg-panel)',
        borderColor:
          currentUser.role === 'admin' ? 'var(--accent)' : 'var(--border-subtle)',
        color: currentUser.role === 'admin' ? 'var(--accent)' : 'var(--text-primary)',
      }}
    >
      {members.map((m) => (
        <option key={m.id} value={m.id}>
          {m.name} ({m.role === 'admin' ? 'Admin' : 'Mod'})
        </option>
      ))}
    </select>
  );
}
