/**
 * Phone helpers for the develop-only WhatsApp simulator.
 *
 * Congo-Brazzaville numbers keep their leading 0 after the country code
 * (06 991 7686 → +242069917686), so local digits are prefixed as they are.
 */

const DEFAULT_COUNTRY_CODE = "242";

/**
 * Turn what an admin typed into E.164, or null when it cannot be a number.
 *
 * Accepts "+242 06 991 76 86", "00242069917686", "242069917686" and the local
 * "069917686". Without a country code, +242 is assumed.
 */
export function normalizeSimPhone(input: string): string | null {
  const trimmed = input.trim();
  if (!trimmed) return null;
  // Only digits, spaces and the usual separators — letters mean a typo.
  if (!/^\+?[\d\s().-]+$/.test(trimmed)) return null;

  const hasPlus = trimmed.startsWith("+");
  let digits = trimmed.replace(/\D/g, "");

  if (!hasPlus && digits.startsWith("00")) {
    digits = digits.slice(2);
  } else if (!hasPlus && !isCountryCoded(digits)) {
    digits = DEFAULT_COUNTRY_CODE + digits;
  }

  if (digits.length < 8 || digits.length > 15 || digits.startsWith("0")) {
    return null;
  }
  return `+${digits}`;
}

/** "242069917686" already carries +242; "069917686" does not. */
function isCountryCoded(digits: string): boolean {
  return digits.startsWith(DEFAULT_COUNTRY_CODE) && digits.length === 12;
}

/** "+242069917686" → "+242 06 991 7686". Other countries are left as they are. */
export function formatSimPhone(e164: string): string {
  const match = /^\+242(\d{2})(\d{3})(\d{4})$/.exec(e164);
  return match ? `+242 ${match[1]} ${match[2]} ${match[3]}` : e164;
}
