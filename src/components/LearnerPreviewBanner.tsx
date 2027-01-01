import { useEffect } from 'react';
import { Eye } from 'lucide-react';
import { useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

const HIDDEN_PATHS = new Set(['/', '/onboarding', '/privacy', '/admin']);

export function LearnerPreviewBanner() {
  const { isStaff, adminPreviewAsLearner, toggleAdminPreviewAsLearner } = useAuth();
  const location = useLocation();
  const visible = isStaff && adminPreviewAsLearner && !HIDDEN_PATHS.has(location.pathname);

  useEffect(() => {
    if (!visible) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (document.querySelector('[role="dialog"]')) return;
      toggleAdminPreviewAsLearner();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [visible, toggleAdminPreviewAsLearner]);

  if (!visible) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed left-4 sm:left-1/2 sm:-translate-x-1/2 bottom-[calc(78px+env(safe-area-inset-bottom))] md:bottom-6 z-[38] rounded-full border-[1.5px] pl-3 pr-1.5 py-1.5 inline-flex items-center gap-2 text-[11.5px] font-bold whitespace-nowrap"
      style={{
        backgroundColor: '#D97706',
        borderColor: '#9A5204',
        color: '#FFFBEB',
        boxShadow: '0 3px 0 #9A5204, 0 10px 24px rgba(154,82,4,0.28)',
      }}
    >
      <Eye size={14} strokeWidth={2.3} aria-hidden="true" />
      <span>Đang xem như học viên</span>
      <button
        type="button"
        onClick={toggleAdminPreviewAsLearner}
        className="bg-[#FFFBEB] text-[#9A5204] text-[11px] font-extrabold px-3 py-1 rounded-full cursor-pointer hover:opacity-90 active:translate-y-px transition-all"
      >
        Thoát
      </button>
    </div>
  );
}
