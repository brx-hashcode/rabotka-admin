export const formatFcfa = (amount: number) =>
  `${amount.toLocaleString("en-US")} FCFA`;

/** "2026-09" → "Sep". Built from parts: `new Date("2026-09-01")` is UTC. */
export function formatMonthLabel(month: string): string {
  const [year, index] = month.split("-").map(Number);
  return new Date(year, index - 1, 1).toLocaleString("en", { month: "short" });
}
