/**
 * Partner-API switches that need nothing but the switch: OTP codes and the
 * worker directory. Like the identity check, each is an app scope that no
 * user grants at sign-in, and each is paid from the app's balance.
 */
export const OTP_SCOPE = "rabotka:otp";
export const WORKERS_SCOPE = "rabotka:workers";

export const PARTNER_SERVICES = {
  [OTP_SCOPE]: {
    title: "OTP codes",
    description: (app: string) =>
      `${app} gives us a WhatsApp number; we send that person a one-time code from Rabotka's number and tell ${app} whether the code typed back is right. ${app} never sees the code. Each code sent is paid from its balance.`,
    on: "OTP codes turned on",
    off: "OTP codes turned off",
  },
  [WORKERS_SCOPE]: {
    title: "Worker directory",
    description: (app: string) =>
      `${app} can list the workers of a trade in a country — first name, initial, city, verified badge and rating, never a contact — and then take one worker's phone and email. Each contact is paid once from its balance, and the worker is told ${app} has it.`,
    on: "Worker directory turned on",
    off: "Worker directory turned off",
  },
} as const;

export type PartnerServiceScope = keyof typeof PARTNER_SERVICES;

export function hasScope(scopes: readonly string[], scope: string): boolean {
  return scopes.includes(scope);
}

/** `scopes` with one switch applied, leaving every other scope untouched. */
export function withScope(
  scopes: readonly string[],
  scope: string,
  enabled: boolean,
): string[] {
  const rest = scopes.filter((s) => s !== scope);
  return enabled ? [...rest, scope] : rest;
}
