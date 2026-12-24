/** Short names where the standard ones repeat the capital (« Congo - Brazzaville »). */
const SHORT_COUNTRY_NAMES: Record<string, string> = { CG: "Congo", CD: "DR Congo" };

/** An ISO country code as an English name, or the code itself if unknown. */
export function countryName(code: string | null | undefined): string | null {
  if (!code) return null;
  if (SHORT_COUNTRY_NAMES[code]) return SHORT_COUNTRY_NAMES[code];
  try {
    return new Intl.DisplayNames(["en"], { type: "region" }).of(code) ?? code;
  } catch {
    return code;
  }
}
