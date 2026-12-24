/**
 * The short-lived token between the two sign-in codes (email or QR approval,
 * then the code app). It lives in this tab's sessionStorage, never in the
 * address bar, so a reload — or a phone browser reloading the tab after you
 * switched to the code app — keeps you on the code-app step.
 */
const KEY = "admin-login-pending-totp";

/** The backend keeps the pending token for 300 s (TOTP_PENDING_TTL). */
const TTL_MS = 290_000;

export function savePendingTotp(token: string): void {
  try {
    sessionStorage.setItem(KEY, JSON.stringify({ token, expiresAt: Date.now() + TTL_MS }));
  } catch {
    // Storage blocked (private mode): the step still works until a reload.
  }
}

export function loadPendingTotp(): string | null {
  try {
    const raw = sessionStorage.getItem(KEY);
    if (!raw) return null;
    const { token, expiresAt } = JSON.parse(raw) as { token?: unknown; expiresAt?: unknown };
    if (typeof token !== "string" || typeof expiresAt !== "number" || expiresAt < Date.now()) {
      sessionStorage.removeItem(KEY);
      return null;
    }
    return token;
  } catch {
    return null;
  }
}

export function clearPendingTotp(): void {
  try {
    sessionStorage.removeItem(KEY);
  } catch {
    // Nothing to clear.
  }
}
