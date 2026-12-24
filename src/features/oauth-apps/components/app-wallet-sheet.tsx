import { useEffect, useState, type ReactNode } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { format, isToday, isYesterday } from "date-fns";
import { toast } from "sonner";
import {
  ArrowDownLeft,
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  Plus,
  SlidersHorizontal,
  Undo2,
} from "lucide-react";
import { Badge } from "#/components/ui/badge";
import { Button } from "#/components/ui/button";
import { Input } from "#/components/ui/input";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "#/components/ui/sheet";
import { Skeleton } from "#/components/ui/skeleton";
import {
  updatePartnerPrices,
  type OAuthApp,
  type PartnerServiceSlug,
  type PartnerWallet,
  type PartnerWalletEntry,
} from "#/lib/api/oauth-apps-controller";
import { cn } from "#/lib/utils";
import { formatFcfa } from "#/lib/api/business-plans-controller";
import {
  partnerWalletKey,
  usePartnerWallet,
} from "#/hooks/use-oauth-app-activity";
import {
  ENTRY_KIND_LABELS,
  PARTNER_SERVICES,
  httpErrorMessage,
  serviceLabel,
} from "../wallet-labels";
import { CreditPartnerWalletDialog } from "./credit-partner-wallet-dialog";

const PAGE_SIZE = 20;

type Props = {
  app: OAuthApp;
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

/**
 * A partner app's prepaid wallet: balance, what it pays per service, and
 * every movement. Money enters only through « Add credit ».
 */
export function AppWalletSheet({ app, open, onOpenChange }: Readonly<Props>) {
  const [page, setPage] = useState(1);
  const [creditOpen, setCreditOpen] = useState(false);
  const wallet = usePartnerWallet(app.id, { page, limit: PAGE_SIZE }, open);
  const data = wallet.data;
  const pages = data
    ? Math.max(1, Math.ceil(data.entries.total / PAGE_SIZE))
    : 1;

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="flex w-full flex-col overflow-hidden sm:max-w-3xl">
        <SheetHeader className="shrink-0">
          <SheetTitle>Wallet</SheetTitle>
          <SheetDescription className="mt-0 flex items-center justify-between gap-4">
            <span className="text-primary text-2xl font-semibold">
              {app.name}
            </span>
            <Button onClick={() => setCreditOpen(true)}>
              <Plus className="size-4" />
              Add credit
            </Button>
          </SheetDescription>
        </SheetHeader>

        <div className="flex-1 overflow-y-auto">
          <div className="space-y-6 p-4">
            {wallet.isError && (
              <p className="text-destructive bg-destructive/5 rounded-lg p-4 text-sm">
                Couldn't load this wallet. Close the drawer and try again.
              </p>
            )}

            <section className="bg-card shadow-soft rounded-lg">
              <div className="grid grid-cols-1 divide-y sm:grid-cols-[1.4fr_1fr] sm:divide-x sm:divide-y-0">
                <div className="p-5">
                  <p className="text-muted-foreground text-xs font-medium">
                    Balance
                  </p>
                  {data ? (
                    <p className="mt-1 text-3xl font-semibold tabular-nums">
                      {formatFcfa(data.balance)}
                    </p>
                  ) : (
                    <Skeleton className="mt-2 h-9 w-36" />
                  )}
                  <p className="text-muted-foreground mt-1 text-xs">
                    What the app can still spend.
                  </p>
                </div>
                <div className="p-5">
                  <p className="text-muted-foreground text-xs font-medium">
                    Spent, last 30 days
                  </p>
                  {data ? (
                    <p className="mt-1 text-xl font-semibold tabular-nums">
                      {formatFcfa(data.spent30d)}
                    </p>
                  ) : (
                    <Skeleton className="mt-2 h-7 w-24" />
                  )}
                  <p className="text-muted-foreground mt-1 text-xs">
                    Charges minus refunds.
                  </p>
                </div>
              </div>
              {app.isSandbox && (
                <p className="text-muted-foreground border-t px-5 py-2.5 text-xs">
                  Test app: every service is free, whatever the prices say.
                </p>
              )}
            </section>

            {data && <PricesForm app={app} wallet={data} />}

            <section className="space-y-3">
              <div className="flex items-end justify-between gap-3">
                <div>
                  <h3 className="text-sm font-semibold">Movements</h3>
                  <p className="text-muted-foreground text-xs">
                    Every change to the balance, newest first.
                  </p>
                </div>
                {data && data.entries.total > 0 && (
                  <span className="text-muted-foreground text-xs tabular-nums">
                    {data.entries.total.toLocaleString()} in all
                  </span>
                )}
              </div>
              <div className="bg-card shadow-soft overflow-hidden rounded-lg">
                {!data && (
                  <div className="divide-y">
                    {Array.from({ length: 4 }, (_, i) => (
                      <div key={i} className="flex items-center gap-3 px-4 py-3">
                        <Skeleton className="size-8 rounded-full" />
                        <Skeleton className="h-4 flex-1" />
                        <Skeleton className="h-4 w-20" />
                      </div>
                    ))}
                  </div>
                )}
                {data?.entries.data.length === 0 && (
                  <p className="text-muted-foreground py-10 text-center text-sm">
                    No movements yet. Money comes in through « Add credit » or a
                    top-up paid by the partner.
                  </p>
                )}
                {data && <MovementList entries={data.entries.data} />}
              </div>
              {pages > 1 && (
                <div className="flex items-center justify-end gap-2 text-sm">
                  <span className="text-muted-foreground">
                    Page {page} of {pages}
                  </span>
                  <Button
                    variant="outline"
                    size="icon"
                    aria-label="Previous page"
                    disabled={page <= 1}
                    onClick={() => setPage((p) => p - 1)}
                  >
                    <ChevronLeft className="size-4" />
                  </Button>
                  <Button
                    variant="outline"
                    size="icon"
                    aria-label="Next page"
                    disabled={page >= pages}
                    onClick={() => setPage((p) => p + 1)}
                  >
                    <ChevronRight className="size-4" />
                  </Button>
                </div>
              )}
            </section>
          </div>
        </div>
      </SheetContent>

      <CreditPartnerWalletDialog
        app={app}
        open={creditOpen}
        onOpenChange={(v) => {
          setCreditOpen(v);
          if (!v) setPage(1);
        }}
      />
    </Sheet>
  );
}

const KIND_ICONS: Record<PartnerWalletEntry["kind"], ReactNode> = {
  TOP_UP: <ArrowDownLeft className="size-4" />,
  CHARGE: <ArrowUpRight className="size-4" />,
  REFUND: <Undo2 className="size-4" />,
  ADJUSTMENT: <SlidersHorizontal className="size-4" />,
};

function dayLabel(date: Date): string {
  if (isToday(date)) return "Today";
  if (isYesterday(date)) return "Yesterday";
  return format(date, "EEEE d MMMM yyyy");
}

/**
 * The ledger as a list grouped by day: what happened on the left, the money
 * on the right. A list rather than a table so nothing scrolls sideways in
 * the drawer.
 */
function MovementList({
  entries,
}: Readonly<{ entries: readonly PartnerWalletEntry[] }>) {
  const days: { label: string; entries: PartnerWalletEntry[] }[] = [];
  for (const entry of entries) {
    const label = dayLabel(new Date(entry.createdAt));
    const last = days.at(-1);
    if (last?.label === label) last.entries.push(entry);
    else days.push({ label, entries: [entry] });
  }

  return (
    <div>
      {days.map((day) => (
        <div key={day.label}>
          <p className="bg-muted/50 text-muted-foreground px-4 py-1.5 text-xs font-medium">
            {day.label}
          </p>
          <ul className="divide-y">
            {day.entries.map((entry) => (
              <MovementRow key={entry.id} entry={entry} />
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}

function MovementRow({ entry }: Readonly<{ entry: PartnerWalletEntry }>) {
  const incoming = entry.amount > 0;
  // A charge or refund is about a service; money moved by hand is about
  // whoever moved it and why.
  const title =
    entry.service && (entry.kind === "CHARGE" || entry.kind === "REFUND")
      ? serviceLabel(entry.service)
      : ENTRY_KIND_LABELS[entry.kind];
  const details = [
    format(new Date(entry.createdAt), "HH:mm"),
    entry.kind === "REFUND" ? "Refund" : null,
    entry.note,
    entry.createdBy && `by ${entry.createdBy}`,
  ].filter(Boolean);

  return (
    <li className="flex items-center gap-3 px-4 py-3">
      <span
        className={cn(
          "inline-flex size-8 shrink-0 items-center justify-center rounded-full",
          incoming
            ? "bg-emerald-500/10 text-emerald-600"
            : "bg-muted text-muted-foreground",
        )}
      >
        {KIND_ICONS[entry.kind]}
      </span>
      <div className="min-w-0 flex-1">
        <p className="flex items-center gap-2 text-sm font-medium">
          <span className="truncate">{title}</span>
          {entry.kind !== "CHARGE" && (
            <Badge variant="secondary" className="shrink-0 font-normal">
              {ENTRY_KIND_LABELS[entry.kind]}
            </Badge>
          )}
        </p>
        <p
          className="text-muted-foreground truncate text-xs"
          title={details.join(" · ")}
        >
          {details.join(" · ")}
        </p>
      </div>
      <div className="shrink-0 text-right">
        <p
          className={cn(
            "text-sm font-semibold tabular-nums",
            incoming ? "text-emerald-600" : "text-foreground",
          )}
        >
          {incoming ? "+" : ""}
          {formatFcfa(entry.amount)}
        </p>
        <p className="text-muted-foreground text-xs tabular-nums">
          Balance {formatFcfa(entry.balanceAfter)}
        </p>
      </div>
    </li>
  );
}

/**
 * This app's own prices. Empty = the global price from Settings › Money.
 */
function PricesForm({
  app,
  wallet,
}: Readonly<{ app: OAuthApp; wallet: PartnerWallet }>) {
  const queryClient = useQueryClient();
  const initial = () =>
    Object.fromEntries(
      PARTNER_SERVICES.map(({ slug }) => [
        slug,
        wallet.prices[slug].override?.toString() ?? "",
      ]),
    ) as Record<PartnerServiceSlug, string>;
  const [form, setForm] = useState(initial);

  // A save elsewhere (or a refetch) moves the saved values: follow them.
  useEffect(() => {
    setForm(initial());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [wallet.prices]);

  const dirty = PARTNER_SERVICES.some(
    ({ slug }) =>
      form[slug].trim() !== (wallet.prices[slug].override?.toString() ?? ""),
  );
  const invalid = PARTNER_SERVICES.some(({ slug }) => {
    const v = form[slug].trim();
    return v !== "" && !(Number.isInteger(Number(v)) && Number(v) >= 0);
  });

  const { mutate, isPending } = useMutation({
    mutationFn: () =>
      updatePartnerPrices(
        app.id,
        Object.fromEntries(
          PARTNER_SERVICES.map(({ slug }) => {
            const v = form[slug].trim();
            return [slug, v === "" ? null : Number(v)];
          }),
        ),
      ),
    onSuccess: (next) => {
      queryClient.setQueryData(partnerWalletKey(app.id, 1, PAGE_SIZE), next);
      void queryClient.invalidateQueries({
        queryKey: ["admin", "oauth-apps", app.id, "wallet"],
      });
      toast.success("Prices saved");
    },
    onError: (err) =>
      toast.error(httpErrorMessage(err, "Couldn't save the prices. Try again.")),
  });

  return (
    <section className="bg-card shadow-soft rounded-lg">
      <div className="flex items-start justify-between gap-3 px-5 pt-4 pb-3">
        <div>
          <h3 className="text-sm font-semibold">Prices for this app</h3>
          <p className="text-muted-foreground text-xs">
            Leave a price empty to use the global one from Settings › Money.
          </p>
        </div>
        <Button
          size="sm"
          disabled={!dirty || invalid || isPending}
          onClick={() => mutate()}
        >
          {isPending ? "Saving…" : "Save prices"}
        </Button>
      </div>
      <ul className="divide-y border-t">
        {PARTNER_SERVICES.map(({ slug, label, unit }) => {
          const price = wallet.prices[slug];
          const custom = form[slug].trim() !== "";
          return (
            <li
              key={slug}
              className="flex flex-wrap items-center gap-x-4 gap-y-2 px-5 py-3"
            >
              <label htmlFor={`price-${slug}`} className="min-w-0 flex-1">
                <span className="flex items-center gap-2 text-sm font-medium">
                  {label}
                  {custom && (
                    <Badge variant="secondary" className="font-normal">
                      Custom
                    </Badge>
                  )}
                </span>
                <span className="text-muted-foreground block text-xs">
                  {unit} · global {formatFcfa(price.global)}
                </span>
              </label>
              <div className="relative w-36 shrink-0">
                <Input
                  id={`price-${slug}`}
                  type="number"
                  min={0}
                  step={1}
                  inputMode="numeric"
                  placeholder={String(price.global)}
                  value={form[slug]}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, [slug]: e.target.value }))
                  }
                  className="pr-14 text-right tabular-nums"
                />
                <span className="text-muted-foreground pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-xs">
                  FCFA
                </span>
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
