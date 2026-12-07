import { useEffect, useMemo, useState } from "react";
import { IconPlus, IconTrash } from "@tabler/icons-react";
import { GeoCombobox } from "#/components/geo-combobox";
import { Button } from "#/components/ui/button";
import { Input } from "#/components/ui/input";
import { useCountries } from "#/hooks/use-geo";

type Row = { code: string; worker: string; employer: string };

/** `{"CG":{"worker":100,"employer":500}}` → rows, in the stored order. */
function toRows(value: string): Row[] {
  try {
    const table = JSON.parse(value || "{}") as Record<
      string,
      { worker: number; employer: number }
    >;
    return Object.entries(table).map(([code, v]) => ({
      code,
      worker: String(v.worker),
      employer: String(v.employer),
    }));
  } catch {
    return [];
  }
}

/**
 * Rows → the stored JSON. A row without a country is left out; an amount left
 * empty is sent as null so the backend refuses the save in words
 * rather than this card guessing a number.
 */
function toValue(rows: Row[]): string {
  const table: Record<string, { worker: number | null; employer: number | null }> = {};
  for (const row of rows) {
    if (!row.code) continue;
    const num = (s: string) => (s.trim() === "" ? null : Number(s));
    table[row.code] = { worker: num(row.worker), employer: num(row.employer) };
  }
  return JSON.stringify(table);
}

/**
 * The welcome credit per country (`fees.welcome_credits_by_country`). A
 * country not listed gets no credit at all. Amounts are XAF, like every amount
 * in the books; users see them in their own country's currency.
 */
export function WelcomeCreditsEditor({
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
      <div className="text-muted-foreground grid grid-cols-[1fr_8rem_8rem_auto] gap-2 text-xs font-medium uppercase tracking-wide">
        <span>Country</span>
        <span>Worker (XAF)</span>
        <span>Employer (XAF)</span>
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
            className="grid grid-cols-[1fr_8rem_8rem_auto] items-center gap-2"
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
              value={row.worker}
              onChange={(e) => set({ worker: e.target.value })}
            />
            <Input
              type="number"
              min={0}
              value={row.employer}
              onChange={(e) => set({ employer: e.target.value })}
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
        onClick={() => update([...rows, { code: "", worker: "", employer: "" }])}
      >
        <IconPlus className="mr-1 size-4" />
        Add a country
      </Button>
      <p className="text-muted-foreground text-[11px]">
        A country that is not listed gets no welcome credit. 0 turns it off for
        that country. Users see the amount in their country&apos;s currency.
      </p>
    </div>
  );
}
