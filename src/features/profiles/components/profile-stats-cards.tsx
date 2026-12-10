import { useQuery } from "@tanstack/react-query";
import { useQueryStates } from "nuqs";

import {
  Card,
  CardAction,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "#/components/ui/card";
import { BreakdownCard } from "#/components/breakdown-card";
import {
  PeriodBadge,
  periodSentence,
} from "#/features/dashboard/components/dashboard-metrics-cards";
import { profilesParsers } from "#/hooks/use-profiles-list";
import { getProfileStats, type AdminProfileStats } from "#/lib/api/profiles-controller";
import { VERIFICATION_STATUS_LABELS } from "#/lib/status-labels";
import { cn } from "#/lib/utils";

const nf = (n: number) => n.toLocaleString();

const KINDS = [
  { key: "businesses", filter: "BUSINESS", title: "Businesses", note: "Organisations on Rabotka Business" },
  { key: "workers", filter: "WORKER", title: "Workers", note: "People who look for work" },
  { key: "employers", filter: "EMPLOYER", title: "Employers", note: "Individuals who hire, not a business" },
] as const;

/** Each status with its colour, in the order a reviewer reads them. */
const CHECKS = [
  { key: "verified", status: "VERIFIED", dot: "bg-emerald-500" },
  { key: "pending", status: "PENDING", dot: "bg-amber-500" },
  { key: "rejected", status: "REJECTED", dot: "bg-rose-500" },
  { key: "notSubmitted", status: "NOT_SUBMITTED", dot: "bg-muted-foreground/40" },
] as const;

/**
 * The four cards above the Profiles table: live businesses, workers and
 * individual employers, then where identity checks stand. A click filters the
 * table to that kind or status; a second click clears it.
 */
export function ProfileStatsCards() {
  const stats = useQuery({
    queryKey: ["admin", "profiles", "stats"],
    queryFn: getProfileStats,
    staleTime: 60_000,
  });
  const [filters, setFilters] = useQueryStates(profilesParsers);
  const only = (list: string[], value: string) => list.length === 1 && list[0] === value;
  const toggle = (key: "profile_type" | "verification_status", value: string) =>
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

  return (
    <div className="*:data-[slot=card]:from-primary/5 *:data-[slot=card]:to-card dark:*:data-[slot=card]:bg-card grid grid-cols-1 gap-4 *:data-[slot=card]:bg-linear-to-t *:data-[slot=card]:shadow-xs @xl/main:grid-cols-2 @5xl/main:grid-cols-4">
      {KINDS.map((k) => {
        const kind = s[k.key];
        const active = only(filters.profile_type, k.filter);
        return (
          <Card
            key={k.key}
            role="button"
            tabIndex={0}
            aria-pressed={active}
            title={active ? "Show every profile" : `Show only ${k.title.toLowerCase()}`}
            onClick={() => toggle("profile_type", k.filter)}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                toggle("profile_type", k.filter);
              }
            }}
            className={cn(
              "@container/card cursor-pointer transition-shadow hover:ring-1 hover:ring-primary/30",
              active && "ring-2 ring-primary/60",
            )}
          >
            <CardHeader>
              <CardDescription>{k.title}</CardDescription>
              <CardTitle className="text-4xl font-bold tabular-nums">{nf(kind.total)}</CardTitle>
              <CardAction>
                <PeriodBadge period={kind.period} />
              </CardAction>
            </CardHeader>
            <CardFooter className="flex-col items-start gap-1 text-sm">
              <p className="font-medium tabular-nums">{periodSentence(kind.period)}</p>
              <p className="text-muted-foreground line-clamp-2">{k.note}</p>
            </CardFooter>
          </Card>
        );
      })}
      <VerificationCard
        verification={s.verification}
        active={filters.verification_status}
        onPick={(status) => toggle("verification_status", status)}
      />
    </div>
  );
}

/** Identity checks: the share verified, a bar, and each status with its count. */
function VerificationCard({
  verification: v,
  active,
  onPick,
}: Readonly<{
  verification: AdminProfileStats["verification"];
  active: string[];
  onPick: (status: string) => void;
}>) {
  const total = v.verified + v.pending + v.rejected + v.notSubmitted;
  return (
    <BreakdownCard
      title="Identity checks"
      headline={`${total ? Math.round((v.verified / total) * 100) : 0}%`}
      unit="verified"
      items={CHECKS.map((c) => ({
        key: c.key,
        label: VERIFICATION_STATUS_LABELS[c.status],
        count: v[c.key],
        dot: c.dot,
        filter: c.status,
      }))}
      active={active}
      onPick={onPick}
      pickedTitle="Show every profile"
    />
  );
}
