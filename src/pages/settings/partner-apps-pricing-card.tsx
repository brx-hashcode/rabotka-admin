import { useEffect, useState } from "react";
import { IconPlugConnected } from "@tabler/icons-react";
import { useSystemConfigCategory } from "#/hooks/use-system-config";
import { Button } from "#/components/ui/button";
import { Input } from "#/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "#/components/ui/card";
import { Separator } from "#/components/ui/separator";
import { PARTNER_SERVICES } from "#/features/oauth-apps/wallet-labels";

/** The SystemConfig key of each service's global price (backend partner-prices.ts). */
const KEYS = {
  login: "fees.partner_price_login",
  otp: "fees.partner_price_otp",
  kyc: "fees.partner_price_kyc",
  worker_contact: "fees.partner_price_worker_contact",
} as const;

type FormState = Record<(typeof KEYS)[keyof typeof KEYS], string>;

const EMPTY: FormState = Object.fromEntries(
  Object.values(KEYS).map((k) => [k, ""]),
) as FormState;

/**
 * What partner apps pay per service, by default. An app can have its own
 * prices (Partner apps › Wallet); a test app pays nothing. 0 = free.
 */
export function PartnerAppsPricingCard() {
  const { configs, isLoading, saveChanges, isSaving } =
    useSystemConfigCategory("FEES");
  const [form, setForm] = useState<FormState>(EMPTY);
  const [initial, setInitial] = useState<FormState>(EMPTY);

  useEffect(() => {
    if (configs.length === 0) return;
    const data = { ...EMPTY };
    for (const item of configs) {
      if (item.key in data) data[item.key as keyof FormState] = item.value;
    }
    setForm(data);
    setInitial(data);
  }, [configs]);

  const isDirty = (Object.keys(form) as (keyof FormState)[]).some(
    (k) => form[k] !== initial[k],
  );
  const isValid = Object.values(form).every(
    (v) => v.trim() !== "" && Number.isInteger(Number(v)) && Number(v) >= 0,
  );

  async function handleSave() {
    await saveChanges(form);
    setInitial(form);
  }

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-4">
        <div className="flex items-center gap-3">
          <div className="bg-primary/10 text-primary flex size-9 items-center justify-center rounded-lg">
            <IconPlugConnected className="size-5" />
          </div>
          <div>
            <CardTitle className="text-base font-semibold">
              Partner apps pricing
            </CardTitle>
            <p className="text-muted-foreground text-xs">
              Taken from each app's prepaid wallet. An app can have its own
              prices; test apps are free. 0 = free.
            </p>
          </div>
        </div>
        <Button
          size="sm"
          onClick={handleSave}
          disabled={!isDirty || !isValid || isSaving || isLoading}
        >
          {isSaving ? "Saving…" : "Save"}
        </Button>
      </CardHeader>

      <Separator />

      <CardContent className="pt-6">
        <div className="grid grid-cols-1 gap-x-6 gap-y-5 sm:grid-cols-2">
          {PARTNER_SERVICES.map(({ slug, label, unit }) => {
            const key = KEYS[slug];
            return (
              <div key={slug} className="space-y-1.5">
                <label
                  htmlFor={key}
                  className="text-muted-foreground block truncate text-xs font-medium uppercase tracking-wide"
                >
                  {label}
                </label>
                <div className="relative flex items-center">
                  <Input
                    id={key}
                    type="number"
                    min={0}
                    step={1}
                    value={form[key]}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, [key]: e.target.value }))
                    }
                    className="pr-14"
                  />
                  <span className="text-muted-foreground pointer-events-none absolute right-3 text-xs font-medium">
                    FCFA
                  </span>
                </div>
                <p className="text-muted-foreground text-[11px]">{unit}</p>
              </div>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
}
