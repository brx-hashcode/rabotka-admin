export type ContactFeeRow = {
  code: string;
  employer: string;
  worker: string;
  recommendation: string;
};

const FIELDS = ["employer", "worker", "recommendation"] as const;

/** `{"CD":{"employer":900,"worker":200,"recommendation":1500}}` → rows, in the stored order. */
export function toRows(value: string): ContactFeeRow[] {
  try {
    const table = JSON.parse(value || "{}") as Record<
      string,
      Partial<Record<(typeof FIELDS)[number], number | null>>
    >;
    return Object.entries(table).map(([code, v]) => ({
      code,
      employer: v.employer == null ? "" : String(v.employer),
      worker: v.worker == null ? "" : String(v.worker),
      recommendation: v.recommendation == null ? "" : String(v.recommendation),
    }));
  } catch {
    return [];
  }
}

/**
 * Rows → the stored JSON. A row without a country is left out; an amount left
 * empty is sent as null so the backend refuses the save in words rather than
 * this card guessing a number.
 */
export function toValue(rows: ContactFeeRow[]): string {
  const table: Record<string, Record<(typeof FIELDS)[number], number | null>> = {};
  for (const row of rows) {
    if (!row.code) continue;
    const num = (s: string) => (s.trim() === "" ? null : Number(s));
    table[row.code] = {
      employer: num(row.employer),
      worker: num(row.worker),
      recommendation: num(row.recommendation),
    };
  }
  return JSON.stringify(table);
}
