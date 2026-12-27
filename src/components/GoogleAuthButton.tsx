import { LogOut } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export function GoogleAuthButton() {
  const navigate = useNavigate();
  const { email, role, signOut } = useAuth();

  if (!email) return null;

  return (
    <div className="flex items-center gap-1.5">
      <span
        className="text-[11px] font-mono-ref px-2.5 py-1 rounded-full border hidden sm:inline-flex"
        style={{
          backgroundColor: role === 'admin' ? 'var(--accent-soft)' : 'var(--bg-panel)',
          borderColor: role === 'admin' ? 'var(--accent)' : 'var(--border-subtle)',
          color: role === 'admin' ? 'var(--accent)' : 'var(--text-primary)',
        }}
      >
        {email}
      </span>
      <button
        type="button"
        onClick={() => {
          signOut();
          navigate('/');
        }}
        title="Đăng xuất"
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
