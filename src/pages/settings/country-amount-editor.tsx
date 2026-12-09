import { useEffect, useMemo, useState } from "react";
import { IconPlus, IconTrash } from "@tabler/icons-react";
import { GeoCombobox } from "#/components/geo-combobox";
import { Button } from "#/components/ui/button";
import { Input } from "#/components/ui/input";
import { useCountries } from "#/hooks/use-geo";
import { toRows, toValue, type CountryAmountRow } from "./country-amount-rows";

/**
 * A per-country table of one XAF amount, stored as `{"CG": 1000}`. A country
 * not listed has no entry; what that means is up to the setting (shown by the
 * caller in `hint`).
 */
export function CountryAmountEditor({
  value,
  onChange,
  amountLabel = "Amount (XAF)",
  hint,
}: Readonly<{
  value: string;
  onChange: (value: string) => void;
  amountLabel?: string;
  hint?: string;
}>) {
  // Local rows: a row just added has no country yet, and would vanish if the
  // rows were only ever read back from the stored value.
  const [rows, setRows] = useState<CountryAmountRow[]>(() => toRows(value));
  useEffect(() => {
    // Loaded or reset from outside (initial fetch, save): take it.
    setRows((current) => (toValue(current) === value ? current : toRows(value)));
  }, [value]);
  const countries = useCountries();
  const nameOf = useMemo(
    () => new Map((countries.data ?? []).map((c) => [c.code, c.name])),
    [countries.data],
  );

  function update(next: CountryAmountRow[]) {
    setRows(next);
    onChange(toValue(next));
  }

  return (
    <div className="space-y-3">
      <div className="text-muted-foreground grid grid-cols-[1fr_8rem_auto] gap-2 text-xs font-medium uppercase tracking-wide">
        <span>Country</span>
        <span>{amountLabel}</span>
        <span className="w-9" />
      </div>
      {rows.map((row, index) => {
        const taken = new Set(rows.map((r) => r.code).filter((c) => c !== row.code));
        const options = (countries.data ?? [])
          .filter((c) => !taken.has(c.code))
          .map((c) => ({ value: c.code, label: c.name }));
        const set = (patch: Partial<CountryAmountRow>) =>
          update(rows.map((r, i) => (i === index ? { ...r, ...patch } : r)));
        return (
          <div
            key={row.code || `new-${index}`}
            className="grid grid-cols-[1fr_8rem_auto] items-center gap-2"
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
              value={row.amount}
              onChange={(e) => set({ amount: e.target.value })}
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
        onClick={() => update([...rows, { code: "", amount: "" }])}
      >
        <IconPlus className="mr-1 size-4" />
        Add a country
      </Button>
      {hint && <p className="text-muted-foreground text-[11px]">{hint}</p>}
    </div>
  );
}
