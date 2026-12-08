import { useQuery } from "@tanstack/react-query";
import { useQueryStates } from "nuqs";

import { BreakdownCard, type BreakdownItem } from "#/components/breakdown-card";
import { Card } from "#/components/ui/card";
import { jobsParsers } from "#/hooks/use-jobs-list";
import {
  getJobOfferStats,
  type AdminJobOfferCount,
} from "#/lib/api/jobs-controller";
import { EMPLOYMENT_TYPE_LABELS } from "#/lib/employment-type";
import {
  JOB_OFFER_STATUS_LABELS,
  PAYMENT_FLOW_LABELS,
} from "#/lib/status-labels";

export const JOB_STATS_QUERY_KEY = ["admin", "jobs", "stats"] as const;

/** The stats query, shared by the cards and the toolbar's country filter. */
export function useJobOfferStats() {
  return useQuery({
    queryKey: JOB_STATS_QUERY_KEY,
    queryFn: getJobOfferStats,
    staleTime: 60_000,
  });
}

/** Each status in a colour that says how it's doing. */
const STATUS_DOT: Record<string, string> = {
  PENDING_APPROVAL: "bg-muted-foreground/60",
  ACTIVE: "bg-emerald-500",
  PARTIALLY_FILLED: "bg-teal-500",
  FILLED: "bg-sky-500",
  IN_PROGRESS: "bg-blue-500",
  COMPLETED: "bg-violet-500",
  DRAFT: "bg-muted-foreground/40",
  EXPIRED: "bg-amber-500",
  CANCELLED: "bg-rose-500",
};

/** Statuses still taking applicants. */
const OPEN = new Set(["ACTIVE", "PARTIALLY_FILLED"]);

/** For parts that are only names: one colour each, in the list's order. */
const SERIES = [
  "bg-sky-500",
  "bg-violet-500",
  "bg-emerald-500",
  "bg-amber-500",
  "bg-rose-500",
  "bg-teal-500",
  "bg-orange-500",
  "bg-indigo-500",
];
const NOT_SET = "bg-muted-foreground/40";

/** Countries named one by one; the rest share one « Others » row. */
const TOP_COUNTRIES = 5;

const regionNames = new Intl.DisplayNames(["en"], { type: "region" });
export function countryName(code: string): string {
  try {
    return regionNames.of(code) ?? code;
  } catch {
    return code;
  }
}

/** Set values in series colours, « not set » last in grey and not clickable. */
function parts(
  rows: AdminJobOfferCount[],
  label: (value: string) => string,
  notSet: string,
): BreakdownItem[] {
  let n = 0;
  return rows.map((r) =>
    r.value == null
      ? { key: "none", label: notSet, count: r.count, dot: NOT_SET }
      : {
          key: r.value,
          label: label(r.value),
          count: r.count,
          dot: SERIES[n++ % SERIES.length],
          filter: r.value,
        },
  );
}

/** « 62% » of the biggest set value, worded after it. */
function lead(rows: AdminJobOfferCount[], label: (value: string) => string) {
  const total = rows.reduce((sum, r) => sum + r.count, 0);
  const top = rows.find((r) => r.value != null);
  if (!top || !total) return { headline: "—", unit: undefined };
  return {
    headline: `${Math.round((top.count / total) * 100)}%`,
    unit: label(top.value!).toLowerCase(),
  };
}

type Filter = "status" | "payment_flow" | "employment_type" | "country_code";

/**
 * The four cards above the Missions table: live offers by status, payment
 * flow, type and country. A click on a part filters the table to it; a second
 * click clears it.
 */
export function JobStatsCards() {
  const stats = useJobOfferStats();
  const [filters, setFilters] = useQueryStates(jobsParsers);
  const only = (list: string[], value: string) =>
    list.length === 1 && list[0] === value;
  const toggle = (key: Filter) => (value: string) =>
    void setFilters({ [key]: only(filters[key], value) ? [] : [value], page: 1 });

  if (stats.isLoading) {
    return (
      <div className="grid grid-cols-1 gap-4 @xl/main:grid-cols-2 @5xl/main:grid-cols-4">
        {["a", "b", "c", "d"].map((k) => (
          <Card key={k} className="h-[150px] animate-pulse" />
        ))}
      </div>
    );
  }
  if (!stats.data) return null;
  const s = stats.data;

  const statusLabel = (v: string) => JOB_OFFER_STATUS_LABELS[v] ?? v;
  const paymentLabel = (v: string) => PAYMENT_FLOW_LABELS[v] ?? v;
  const typeLabel = (v: string) =>
    EMPLOYMENT_TYPE_LABELS[v as keyof typeof EMPLOYMENT_TYPE_LABELS] ?? v;

  const open = s.status
    .filter((r) => r.value != null && OPEN.has(r.value))
    .reduce((sum, r) => sum + r.count, 0);

  // The biggest countries by name, the rest together, « no country » last.
  const named = s.country.filter((r) => r.value != null);
  const others = named.slice(TOP_COUNTRIES).reduce((sum, r) => sum + r.count, 0);
  const none = s.country.find((r) => r.value == null);
  const countries: BreakdownItem[] = [
    ...parts(named.slice(0, TOP_COUNTRIES), countryName, ""),
    ...(others > 0
      ? [{ key: "others", label: "Others", count: others, dot: NOT_SET }]
      : []),
    ...(none
      ? [{ key: "none", label: "No country", count: none.count, dot: "bg-muted" }]
      : []),
  ];

  const payment = lead(s.paymentFlow, paymentLabel);
  const type = lead(s.employmentType, typeLabel);

  return (
    <div className="*:data-[slot=card]:from-primary/5 *:data-[slot=card]:to-card dark:*:data-[slot=card]:bg-card grid grid-cols-1 gap-4 *:data-[slot=card]:bg-linear-to-t *:data-[slot=card]:shadow-xs @xl/main:grid-cols-2 @5xl/main:grid-cols-4">
      <BreakdownCard
        title="Status"
        headline={open.toLocaleString()}
        unit={`open of ${s.total.toLocaleString()}`}
        items={s.status.flatMap((r) =>
          r.value == null
            ? []
            : [
                {
                  key: r.value,
                  label: statusLabel(r.value),
                  count: r.count,
                  dot: STATUS_DOT[r.value] ?? NOT_SET,
                  filter: r.value,
                },
              ],
        )}
        active={filters.status}
        onPick={toggle("status")}
        pickedTitle="Show every offer"
      />
      <BreakdownCard
        title="Payment flow"
        headline={payment.headline}
        unit={payment.unit}
        items={parts(s.paymentFlow, paymentLabel, "Not set")}
        active={filters.payment_flow}
        onPick={toggle("payment_flow")}
        pickedTitle="Show every offer"
      />
      <BreakdownCard
        title="Offer type"
        headline={type.headline}
        unit={type.unit}
        items={parts(s.employmentType, typeLabel, "Not set")}
        active={filters.employment_type}
        onPick={toggle("employment_type")}
        pickedTitle="Show every offer"
      />
      <BreakdownCard
        title="Countries"
        headline={named.length.toLocaleString()}
        unit={named.length === 1 ? "country" : "countries"}
        items={countries}
        active={filters.country_code}
        onPick={toggle("country_code")}
        pickedTitle="Show every offer"
      />
    </div>
  );
}
