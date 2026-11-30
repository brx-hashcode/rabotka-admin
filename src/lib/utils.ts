import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatXAF(amount: number): string {
  return new Intl.NumberFormat("fr-CM", {
    style: "currency",
    currency: "XAF",
  }).format(amount);
}

const CFA_CURRENCIES = new Set(["XAF", "XOF"]);

/**
 * A job offer's pay in the offer's own currency (formatting only, no
 * conversion). CFA-zone offers read «15 000 FCFA»; anything else uses the
 * currency's narrow symbol («50 $»). A missing currency means XAF.
 */
export function formatOfferPay(
  amount: number,
  currency: string | null | undefined,
): string {
  const code = (currency || "XAF").toUpperCase();
  if (CFA_CURRENCIES.has(code)) {
    return `${new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 0 }).format(amount)} FCFA`;
  }
  const digits = Number.isInteger(amount) ? 0 : 2;
  try {
    return new Intl.NumberFormat("fr-FR", {
      style: "currency",
      currency: code,
      currencyDisplay: "narrowSymbol",
      minimumFractionDigits: digits,
      maximumFractionDigits: digits,
    }).format(amount);
  } catch {
    return `${amount.toLocaleString("fr-FR")} ${code}`;
  }
}

export function isCfaCurrency(currency: string | null | undefined): boolean {
  return CFA_CURRENCIES.has((currency || "XAF").toUpperCase());
}

/** The symbol (or FCFA) to label an offer-pay input with. */
export function offerCurrencyLabel(
  currency: string | null | undefined,
): string {
  const code = (currency || "XAF").toUpperCase();
  if (CFA_CURRENCIES.has(code)) return "FCFA";
  try {
    const part = new Intl.NumberFormat("fr-FR", {
      style: "currency",
      currency: code,
      currencyDisplay: "narrowSymbol",
    })
      .formatToParts(0)
      .find((p) => p.type === "currency");
    return part?.value ?? code;
  } catch {
    return code;
  }
}

export function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/);
  const a = parts[0]?.[0] ?? "";
  const b = parts[1]?.[0] ?? "";
  
  return (a + b).toUpperCase().slice(0, 2) || "?";
}
