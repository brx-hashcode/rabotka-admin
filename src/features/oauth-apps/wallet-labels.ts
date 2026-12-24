import { httpStatusOf } from "#/lib/auth/session";
import type {
  PartnerServiceSlug,
  PartnerWalletEntryKind,
} from "#/lib/api/oauth-apps-controller";

/** The paid partner services, in the order the admin reads them. */
export const PARTNER_SERVICES: {
  slug: PartnerServiceSlug;
  label: string;
  unit: string;
}[] = [
  { slug: "login", label: "Login with Rabotka", unit: "per sign-in" },
  { slug: "otp", label: "OTP code", unit: "per code sent" },
  {
    slug: "kyc",
    label: "Identity check (KYC)",
    unit: "per check, refunded if never answered",
  },
  {
    slug: "worker_contact",
    label: "Worker contact",
    unit: "per worker, first time only",
  },
];

export function serviceLabel(slug: PartnerServiceSlug | null): string {
  return PARTNER_SERVICES.find((s) => s.slug === slug)?.label ?? "—";
}

export const ENTRY_KIND_LABELS: Record<PartnerWalletEntryKind, string> = {
  TOP_UP: "Top-up",
  ADJUSTMENT: "Adjustment",
  CHARGE: "Charge",
  REFUND: "Refund",
};

/**
 * The API's own words for a refused change (« Le solde ne peut pas devenir
 * négatif »), which say more than a generic retry message.
 */
export function httpErrorMessage(err: unknown, fallback: string): string {
  const status = httpStatusOf(err);
  if (status === 400 && err instanceof Error && err.message) return err.message;
  return fallback;
}
