import { useEffect, useMemo, useState } from "react";
import { IconPlus, IconTrash } from "@tabler/icons-react";
import { GeoCombobox } from "#/components/geo-combobox";
import { Button } from "#/components/ui/button";
import { Input } from "#/components/ui/input";
import { useCountries } from "#/hooks/use-geo";
import { toRows, toValue, type ContactFeeRow as Row } from "./contact-fee-rows";

/**
 * The contact fees per country (`fees.contact_fees_by_country`): the unlock
 * fees of an offer in that country (employer and worker) and the
 * recommendation contact fee of an employer in it. A country not listed pays
 * the default fees above. Amounts are XAF, like every amount in the books;
 * users see them in their own country's currency.
 */
export function ContactFeesEditor({
  value,
  onChange,
}: Readonly<{ value: string; onChange: (value: string) => void }>) {
  // Local rows: a row just added has no country yet, and would vanish if the
  // rows were only ever read back from the stored value.
  const [rows, setRows] = useState<Row[]>(() => toRows(value));
  useEffect(() => {
    // Loaded or reset from outside (initial fetch, save): take it.
    setRows((current) => (toValue(current) === value ? current : toRows(value)));
  }, [value]);
  const countries = useCountries();
  const nameOf = useMemo(
    () => new Map((countries.data ?? []).map((c) => [c.code, c.name])),
    [countries.data],
  );

  function update(next: Row[]) {
    setRows(next);
    onChange(toValue(next));
  }

  return (
    <div className="space-y-3">
      <div className="text-muted-foreground grid grid-cols-[1fr_8rem_8rem_8rem_auto] gap-2 text-xs font-medium uppercase tracking-wide">
        <span>Country</span>
        <span>Unlock – Employer (XAF)</span>
        <span>Unlock – Worker (XAF)</span>
        <span>Recommendation (XAF)</span>
        <span className="w-9" />
      </div>
      {rows.map((row, index) => {
        const taken = new Set(rows.map((r) => r.code).filter((c) => c !== row.code));
        const options = (countries.data ?? [])
          .filter((c) => !taken.has(c.code))
          .map((c) => ({ value: c.code, label: c.name }));
        const set = (patch: Partial<Row>) =>
          update(rows.map((r, i) => (i === index ? { ...r, ...patch } : r)));
        return (
          <div
            key={row.code || `new-${index}`}
            className="grid grid-cols-[1fr_8rem_8rem_8rem_auto] items-center gap-2"
          >
            <GeoCombobox
              options={options}
              value={row.code || null}
              onChange={(code) => set({ code: code ?? "" })}
              placeholder={row.code ? (nameOf.get(row.code) ?? row.code) : "Country"}
              searchPlaceholder="Search a country…"
            />
            <Input
              type="number"
              min={0}
              aria-label="Unlock fee – Employer (XAF)"
              value={row.employer}
              onChange={(e) => set({ employer: e.target.value })}
            />
            <Input
              type="number"
              min={0}
              aria-label="Unlock fee – Worker (XAF)"
              value={row.worker}
              onChange={(e) => set({ worker: e.target.value })}
            />
            <Input
              type="number"
              min={0}
              aria-label="Recommendation contact fee (XAF)"
              value={row.recommendation}
              onChange={(e) => set({ recommendation: e.target.value })}
            />
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="text-muted-foreground hover:text-destructive h-9"
              aria-label={`Remove ${nameOf.get(row.code) ?? "this country"}`}
              onClick={() => update(rows.filter((_, i) => i !== index))}
            >
              <IconTrash className="size-4" />
            </Button>
          </div>
        );
      })}
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={() =>
          update([...rows, { code: "", employer: "", worker: "", recommendation: "" }])
        }
      >
        <IconPlus className="mr-1 size-4" />
        Add a country
      </Button>
      <p className="text-muted-foreground text-[11px]">
        The unlock fees follow the offer&apos;s country; the recommendation fee
        follows the employer&apos;s. A country that is not listed pays the
        default fees above. Users see the amount in their country&apos;s
        currency.
      </p>
    </div>
  );
}
