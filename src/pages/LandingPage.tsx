import { useEffect, useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { BookOpen, LogIn, Play, Sparkles } from 'lucide-react';
import { PilgrimAvatar } from '../components/PilgrimAvatar';
import { BrandLogo } from '../components/BrandLogo';
import { useAuth } from '../context/AuthContext';
import { useAppStore } from '../store/useAppStore';
import { isAwsConfigured } from '../lib/awsAuth';
import { awsApi, isAwsApiConfigured } from '../lib/apiClient';
import {
  DEFAULT_LANDING_CONFIG,
  formatSiteTitle,
  mergeLandingConfig,
  type LandingConfig,
} from '../lib/landingConfig';

const LANDING_CACHE_KEY = 'bible-awake-landing-config-v1';

export function LandingPage() {
  const navigate = useNavigate();
  const { loading, isAuthenticated, role, signInGoogle, signInLocal } = useAuth();
  const { profile } = useAppStore();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [config, setConfig] = useState<LandingConfig>(() => {
    try {
      const cached = localStorage.getItem(LANDING_CACHE_KEY);
      if (cached) return mergeLandingConfig(JSON.parse(cached));
    } catch {
      // ignore invalid cache
    }
    return DEFAULT_LANDING_CONFIG;
  });

  useEffect(() => {
    document.title = formatSiteTitle(config.eyebrow);
  }, [config.eyebrow]);

  useEffect(() => {
    if (!isAwsApiConfigured) return;
    let cancelled = false;
    awsApi
      .getLandingConfig()
      .then((res) => {
        if (cancelled || !res.config) return;
        const merged = mergeLandingConfig(res.config);
        setConfig(merged);
        try {
          localStorage.setItem(LANDING_CACHE_KEY, JSON.stringify(merged));
        } catch {
          // ignore
        }
      })
      .catch(() => {
        // Keep cached/default content seamlessly
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // Reset button state if user hits browser Back from Google/Cognito OAuth (bfcache restore)
  useEffect(() => {
    const resetBusy = () => setBusy(false);
    const onVisibility = () => {
      if (document.visibilityState === 'visible') setBusy(false);
    };
    window.addEventListener('pageshow', resetBusy);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('pageshow', resetBusy);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);

  if (loading) {
    return (
      <div
        className="min-h-dvh flex flex-col items-center justify-center gap-3"
        style={{ backgroundColor: 'var(--bg-canvas)' }}
      >
        <div
          className="w-7 h-7 rounded-full border-2 animate-spin"
          style={{ borderColor: 'var(--border-subtle)', borderTopColor: 'var(--accent)' }}
        />
        <p className="text-[13px]" style={{ color: 'var(--text-subtle)' }}>
          Đang kiểm tra đăng nhập...
        </p>
      </div>
    );
  }

  if (isAuthenticated) {
    return (
      <Navigate
        to={role !== 'admin' && !profile.onboardingCompleted ? '/onboarding' : '/roadmap'}
        replace
      />
    );
  }

  const handleGoogleLogin = async () => {
    setBusy(true);
    setErr(null);
    try {
      await signInGoogle();
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Không thể mở đăng nhập Google.');
      setBusy(false);
    }
  };

  return (
    <div className="min-h-dvh flex flex-col" style={{ backgroundColor: 'var(--bg-canvas)' }}>
      {/* Minimal Public Header */}
      <header className="w-full max-w-5xl mx-auto px-5 h-16 flex items-center justify-between">
        <BrandLogo size="md" />
      </header>

      {/* Hero */}
      <main className="flex-1 w-full max-w-4xl mx-auto px-5 py-10 sm:py-16 flex flex-col items-center justify-center text-center">
        <div className="mb-5 flex flex-col items-center">
          {config.bubbleText.trim() && (
            <div
              className="px-3.5 py-1.5 rounded-2xl border text-[12px] font-medium mb-2"
              style={{
                backgroundColor: 'var(--bg-card)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-primary)',
                boxShadow: 'var(--shadow-card)',
              }}
            >
              {config.bubbleText}
            </div>
          )}
          <PilgrimAvatar outfit={config.outfit} size={126} />
        </div>

        {config.eyebrow.trim() && (
          <p
            className="font-mono-ref text-[11px] uppercase tracking-[0.22em] mb-3"
            style={{ color: 'var(--accent)' }}
          >
            {config.eyebrow}
          </p>
        )}

        <h1
          className="font-serif-bible text-4xl sm:text-5xl font-semibold leading-[1.15] tracking-tight max-w-xl mb-4"
          style={{ color: 'var(--text-primary)' }}
        >
          {config.headline}
        </h1>

        <p
          className="text-[15px] leading-relaxed max-w-lg mb-8"
          style={{ color: 'var(--text-muted)' }}
        >
          {config.subhead}
        </p>

        {/* Primary Google Sign-In CTA */}
        <button
          type="button"
          disabled={busy}
          onClick={handleGoogleLogin}
          className="tactile-btn inline-flex items-center gap-2.5 px-7 py-3.5 rounded-full text-[15px] font-semibold cursor-pointer disabled:opacity-60"
        >
          <LogIn size={18} strokeWidth={2.2} />
          {busy ? 'Đang chuyển tới Google...' : config.ctaLabel}
        </button>

        {err && (
          <p
            className="mt-3 text-[12.5px] px-3.5 py-2 rounded-xl border"
            style={{
              backgroundColor: 'var(--bg-panel)',
              borderColor: 'var(--accent)',
              color: 'var(--text-primary)',
            }}
          >
            {err}
          </p>
        )}

        {/* Local dev preview shortcuts (hidden automatically in production with AWS env vars) */}
        {!isAwsConfigured && (
          <div className="mt-6 pt-5 border-t w-full max-w-md space-y-2" style={{ borderColor: 'var(--border-subtle)' }}>
            <p className="text-[11px] font-mono-ref uppercase tracking-[0.14em]" style={{ color: 'var(--text-subtle)' }}>
              Chế độ local · vào thử vai trò
            </p>
            <div className="flex flex-wrap items-center justify-center gap-2">
              {[
                { id: 'learner', label: 'Học viên' },
                { id: 'member-quan', label: 'Quân (Mod)' },
                { id: 'member-thao', label: 'Thảo (Admin)' },
              ].map((u) => (
                <button
                  key={u.id}
                  type="button"
                  onClick={() => {
                    signInLocal(u.id);
                    navigate('/roadmap');
                  }}
                  className="text-[12px] font-medium px-3.5 py-1.5 rounded-full border cursor-pointer hover:opacity-80"
                  style={{
                    backgroundColor: 'var(--bg-card)',
                    borderColor: 'var(--border-subtle)',
                    color: 'var(--text-primary)',
                  }}
                >
                  {u.label}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* 3-step clean feature preview */}
        {config.showSteps && (
          <div className="mt-14 w-full grid grid-cols-1 sm:grid-cols-3 gap-4 text-left">
            {config.steps.map((item, idx) => {
              const Icon = idx === 0 ? BookOpen : idx === 1 ? Sparkles : Play;
              return (
                <div
                  key={idx}
                  className="rounded-2xl border p-5 space-y-2"
                  style={{
                    backgroundColor: 'var(--bg-card)',
                    borderColor: 'var(--border-subtle)',
                  }}
                >
                  <div className="flex items-center gap-2">
                    <span
                      className="w-7 h-7 rounded-lg flex items-center justify-center"
                      style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent)' }}
                    >
                      <Icon size={14} />
                    </span>
                    <span
                      className="font-mono-ref text-[10.5px] uppercase tracking-[0.14em]"
                      style={{ color: 'var(--text-subtle)' }}
                    >
                      {item.step}
                    </span>
                  </div>
                  <h2
                    className="font-serif-bible text-[17px] font-semibold"
                    style={{ color: 'var(--text-primary)' }}
                  >
                    {item.title}
                  </h2>
                  <p className="text-[12.5px] leading-relaxed" style={{ color: 'var(--text-muted)' }}>
                    {item.desc}
                  </p>
                </div>
              );
            })}
          </div>
        )}
      </main>
    </div>
  );
}
