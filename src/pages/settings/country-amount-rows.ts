export type CountryAmountRow = { code: string; amount: string };

/** `{"CG":1000,"CD":1500}` → rows, in the stored order. */
export function toRows(value: string): CountryAmountRow[] {
  try {
    const table = JSON.parse(value || "{}") as Record<string, number | null>;
    return Object.entries(table).map(([code, amount]) => ({
      code,
      amount: amount == null ? "" : String(amount),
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
export function toValue(rows: CountryAmountRow[]): string {
  const table: Record<string, number | null> = {};
  for (const row of rows) {
    if (!row.code) continue;
    table[row.code] = row.amount.trim() === "" ? null : Number(row.amount);
  }
  return JSON.stringify(table);
}
