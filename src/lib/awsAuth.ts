const TOKEN_STORAGE_KEY = 'lhs-cognito-session-v1';
const PKCE_VERIFIER_KEY = 'lhs-cognito-pkce-verifier';
const PKCE_REDIRECT_KEY = 'lhs-cognito-pkce-redirect';
const PKCE_STATE_KEY = 'lhs-cognito-pkce-state';

const region = import.meta.env.VITE_AWS_REGION as string | undefined;
const clientId = import.meta.env.VITE_COGNITO_CLIENT_ID as string | undefined;
const domain = (import.meta.env.VITE_COGNITO_DOMAIN as string | undefined)?.replace(/\/+$/, '');

export const isAwsConfigured = Boolean(
  region &&
    clientId &&
    domain &&
    !clientId.includes('YOUR_') &&
    !domain.includes('YOUR_'),
);

export interface CognitoSession {
  idToken: string;
  accessToken: string;
  refreshToken?: string;
  email: string;
  expiresAt: number;
}

function base64UrlEncode(bytes: Uint8Array): string {
  let str = '';
  for (const b of bytes) str += String.fromCharCode(b);
  return btoa(str).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function decodeJwtPayload(token: string): Record<string, unknown> {
  try {
    const part = token.split('.')[1];
    if (!part) return {};
    const base64 = part.replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), '=');
    const binary = atob(padded);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
    const utf8 = new TextDecoder().decode(bytes);
    return JSON.parse(utf8) as Record<string, unknown>;
  } catch {
    return {};
  }
}

export function getSavedCognitoSession(): CognitoSession | null {
  try {
    const raw = localStorage.getItem(TOKEN_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CognitoSession;
    if (!parsed.idToken) {
      localStorage.removeItem(TOKEN_STORAGE_KEY);
      return null;
    }
    if (Date.now() >= parsed.expiresAt) {
      if (!parsed.refreshToken) {
        localStorage.removeItem(TOKEN_STORAGE_KEY);
      }
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

let inflightRefresh: Promise<CognitoSession | null> | null = null;

export async function refreshCognitoSession(): Promise<CognitoSession | null> {
  if (!isAwsConfigured) return null;
  if (inflightRefresh) return inflightRefresh;

  let stored: CognitoSession | null = null;
  try {
    const raw = localStorage.getItem(TOKEN_STORAGE_KEY);
    stored = raw ? (JSON.parse(raw) as CognitoSession) : null;
  } catch {
    stored = null;
  }
  if (!stored?.refreshToken) return null;

  inflightRefresh = (async () => {
    try {
      const body = new URLSearchParams({
        grant_type: 'refresh_token',
        client_id: clientId!,
        refresh_token: stored!.refreshToken!,
      });
      const res = await fetch(`${domain}/oauth2/token`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body,
      });
      if (!res.ok) {
        localStorage.removeItem(TOKEN_STORAGE_KEY);
        return null;
      }
      const tokens = (await res.json()) as {
        id_token: string;
        access_token: string;
        refresh_token?: string;
        expires_in: number;
      };
      const payload = decodeJwtPayload(tokens.id_token);
      const next: CognitoSession = {
        idToken: tokens.id_token,
        accessToken: tokens.access_token,
        refreshToken: tokens.refresh_token ?? stored!.refreshToken,
        email: String(payload.email ?? stored!.email ?? '').toLowerCase(),
        expiresAt: Date.now() + Math.max(60, tokens.expires_in - 60) * 1000,
      };
      localStorage.setItem(TOKEN_STORAGE_KEY, JSON.stringify(next));
      return next;
    } catch {
      return null;
    }
  })();

  try {
    return await inflightRefresh;
  } finally {
    inflightRefresh = null;
  }
}

export async function getValidCognitoSession(): Promise<CognitoSession | null> {
  const saved = getSavedCognitoSession();
  if (saved) return saved;
  return refreshCognitoSession();
}

/**
 * Start Cognito Hosted UI OAuth 2.0 Authorization Code + PKCE flow (Google IdP).
 */
export async function signInWithCognitoGoogle(redirectUri?: string): Promise<void> {
  if (!isAwsConfigured) {
    throw new Error('Chưa cấu hình VITE_AWS_REGION / VITE_COGNITO_CLIENT_ID / VITE_COGNITO_DOMAIN.');
  }
  const verifierBytes = new Uint8Array(32);
  crypto.getRandomValues(verifierBytes);
  const verifier = base64UrlEncode(verifierBytes);
  sessionStorage.setItem(PKCE_VERIFIER_KEY, verifier);

  const stateBytes = new Uint8Array(16);
  crypto.getRandomValues(stateBytes);
  const state = base64UrlEncode(stateBytes);
  sessionStorage.setItem(PKCE_STATE_KEY, state);

  const hashBuffer = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier));
  const challenge = base64UrlEncode(new Uint8Array(hashBuffer));

  const targetRedirect =
    redirectUri ??
    (window.location.pathname.startsWith('/admin')
      ? `${window.location.origin}/admin`
      : `${window.location.origin}/`);
  sessionStorage.setItem(PKCE_REDIRECT_KEY, targetRedirect);
  const params = new URLSearchParams({
    client_id: clientId!,
    response_type: 'code',
    scope: 'openid email profile',
    redirect_uri: targetRedirect,
    state,
    code_challenge_method: 'S256',
    code_challenge: challenge,
    identity_provider: 'Google',
  });

  window.location.assign(`${domain}/oauth2/authorize?${params.toString()}`);
}

let inflightCallback: Promise<CognitoSession | null> | null = null;

/**
 * Exchange authorization `?code=...` returned by Cognito Hosted UI for tokens.
 * Deduplicates concurrent calls from App, GoogleAuthButton, and AdminPage.
 */
export async function handleCognitoCallback(): Promise<CognitoSession | null> {
  if (!isAwsConfigured) return getSavedCognitoSession();
  if (inflightCallback) return inflightCallback;

  inflightCallback = (async () => {
    const url = new URL(window.location.href);
    const code = url.searchParams.get('code');
    if (!code) return getSavedCognitoSession();

    const verifier = sessionStorage.getItem(PKCE_VERIFIER_KEY);
    const savedRedirect = sessionStorage.getItem(PKCE_REDIRECT_KEY);
    const savedState = sessionStorage.getItem(PKCE_STATE_KEY);
    const returnedState = url.searchParams.get('state');
    sessionStorage.removeItem(PKCE_VERIFIER_KEY);
    sessionStorage.removeItem(PKCE_REDIRECT_KEY);
    sessionStorage.removeItem(PKCE_STATE_KEY);
    if (!verifier || !savedState || returnedState !== savedState) {
      url.searchParams.delete('code');
      url.searchParams.delete('state');
      window.history.replaceState({}, '', url.toString());
      return getSavedCognitoSession();
    }

    const redirectUri = savedRedirect || `${window.location.origin}${window.location.pathname}`;
    const body = new URLSearchParams({
      grant_type: 'authorization_code',
      client_id: clientId!,
      code,
      redirect_uri: redirectUri,
      code_verifier: verifier,
    });

    const res = await fetch(`${domain}/oauth2/token`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body,
    });
    if (!res.ok) return null;

    const tokens = (await res.json()) as {
      id_token: string;
      access_token: string;
      refresh_token?: string;
      expires_in: number;
    };
    const payload = decodeJwtPayload(tokens.id_token);
    const session: CognitoSession = {
      idToken: tokens.id_token,
      accessToken: tokens.access_token,
      refreshToken: tokens.refresh_token,
      email: String(payload.email ?? '').toLowerCase(),
      expiresAt: Date.now() + Math.max(60, tokens.expires_in - 60) * 1000,
    };
    localStorage.setItem(TOKEN_STORAGE_KEY, JSON.stringify(session));

    url.searchParams.delete('code');
    url.searchParams.delete('state');
    window.history.replaceState({}, '', url.toString());
    return session;
  })();

  try {
    return await inflightCallback;
  } finally {
    inflightCallback = null;
  }
}

export function clearSavedCognitoSession(): void {
  localStorage.removeItem(TOKEN_STORAGE_KEY);
}

export function signOutCognito(): void {
  clearSavedCognitoSession();
  if (!isAwsConfigured) return;
  const params = new URLSearchParams({
    client_id: clientId!,
    logout_uri: `${window.location.origin}/`,
  });
  window.location.assign(`${domain}/logout?${params.toString()}`);
}
