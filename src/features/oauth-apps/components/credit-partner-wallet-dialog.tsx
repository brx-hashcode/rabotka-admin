import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { format } from "date-fns";
import { toast } from "sonner";
import { ArrowDownLeft, ArrowUpRight, History } from "lucide-react";
import { Button } from "#/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "#/components/ui/dialog";
import { Input } from "#/components/ui/input";
import { Label } from "#/components/ui/label";
import { Skeleton } from "#/components/ui/skeleton";
import { cn } from "#/lib/utils";
import {
  creditPartnerWallet,
  type OAuthApp,
  type PartnerWalletEntry,
} from "#/lib/api/oauth-apps-controller";
import { formatFcfa } from "#/lib/api/business-plans-controller";
import {
  partnerWalletKey,
  usePartnerWallet,
} from "#/hooks/use-oauth-app-activity";
import { ENTRY_KIND_LABELS, httpErrorMessage, serviceLabel } from "../wallet-labels";

type Kind = "TOP_UP" | "ADJUSTMENT";
type Direction = "add" | "remove";

const KINDS: { value: Kind; label: string; hint: string }[] = [
  {
    value: "TOP_UP",
    label: "Top-up",
    hint: "The partner paid us: add the amount to their balance.",
  },
  {
    value: "ADJUSTMENT",
    label: "Adjustment",
    hint: "Fix a mistake, up or down. The balance can't go below 0.",
  },
];

/** One-tap amounts for a top-up, in FCFA. Typing any other amount works too. */
const QUICK_AMOUNTS = [5_000, 10_000, 25_000, 50_000, 100_000];

const RECENT = 8;

type Props = {
  app: Pick<OAuthApp, "id" | "name" | "logoUrl">;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Opens the full history. Absent when the dialog is opened from it. */
  onShowHistory?: () => void;
};

/**
 * Adds money to a partner app's wallet by hand: the partner paid Rabotka
 * off-platform (transfer, mobile money). An adjustment corrects a mistake and
 * may be negative; the API keeps the balance at or above zero. Every figure
 * shown here comes from the API.
 */
export function CreditPartnerWalletDialog({
  app,
  open,
  onOpenChange,
  onShowHistory,
}: Readonly<Props>) {
  const queryClient = useQueryClient();
  const wallet = usePartnerWallet(app.id, { page: 1, limit: 20 }, open);
  const [kind, setKind] = useState<Kind>("TOP_UP");
  const [direction, setDirection] = useState<Direction>("remove");
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");

  // Always typed as a positive amount; an adjustment's direction is chosen,
  // never typed as a minus sign that is easy to forget.
  const parsed = Number(amount);
  const amountValid =
    amount.trim() !== "" && Number.isInteger(parsed) && parsed > 0;
  const signed =
    kind === "ADJUSTMENT" && direction === "remove" ? -parsed : parsed;
  const noteValid = kind === "TOP_UP" || note.trim().length > 0;

  function reset() {
    setKind("TOP_UP");
    setDirection("remove");
    setAmount("");
    setNote("");
  }

  function handleOpenChange(v: boolean) {
    if (!v) reset();
    onOpenChange(v);
  }

  const { mutate, isPending } = useMutation({
    mutationFn: () =>
      creditPartnerWallet(app.id, {
        amount: signed,
        kind,
        note: note.trim() || undefined,
      }),
    onSuccess: (next) => {
      // The API returns the wallet as it now is: the first page shows at once.
      queryClient.setQueryData(partnerWalletKey(app.id, 1, 20), next);
      void queryClient.invalidateQueries({
        queryKey: ["admin", "oauth-apps"],
      });
      toast.success(`${app.name}: balance is now ${formatFcfa(next.balance)}`);
      handleOpenChange(false);
    },
    onError: (err) =>
      toast.error(
        httpErrorMessage(err, "Couldn't update the wallet. Try again."),
      ),
  });

  const data = wallet.data;
  const recent = data?.entries.data.slice(0, RECENT) ?? [];
  const active = KINDS.find((k) => k.value === kind)!;

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="gap-0 p-0 sm:max-w-3xl">
        <DialogHeader className="space-y-0 p-6 pb-4">
          <DialogTitle className="flex items-center gap-3">
            {app.logoUrl ? (
              <img
                src={app.logoUrl}
                alt=""
                className="size-9 shrink-0 rounded-lg object-cover"
              />
            ) : (
              <span className="bg-muted text-muted-foreground flex size-9 shrink-0 items-center justify-center rounded-lg text-xs font-semibold">
                {app.name.slice(0, 2).toUpperCase()}
              </span>
            )}
            <span className="min-w-0">
              <span className="block text-base">Add credit</span>
              <span className="text-muted-foreground block truncate text-sm font-normal">
                {app.name}
              </span>
            </span>
          </DialogTitle>
        </DialogHeader>

        <div className="grid gap-6 px-6 md:grid-cols-2">
          <div className="space-y-5">
            <div className="bg-muted/50 rounded-lg p-4">
              <p className="text-muted-foreground text-xs font-medium">
                Current balance
              </p>
              {data ? (
                <p className="mt-1 text-3xl font-semibold tabular-nums">
                  {formatFcfa(data.balance)}
                </p>
              ) : (
                <Skeleton className="mt-2 h-9 w-40" />
              )}
              {data && data.spent30d > 0 && (
                <p className="text-muted-foreground mt-1 text-xs">
                  {formatFcfa(data.spent30d)} spent in the last 30 days
                </p>
              )}
            </div>

            <form
              id="partner-credit-form"
              onSubmit={(e) => {
                e.preventDefault();
                if (amountValid && noteValid) mutate();
              }}
              className="space-y-4"
            >
              <div className="space-y-2">
                <div
                  role="radiogroup"
                  aria-label="Type"
                  className="bg-muted grid grid-cols-2 gap-1 rounded-lg p-1"
                >
                  {KINDS.map((k) => (
                    <button
                      key={k.value}
                      type="button"
                      role="radio"
                      aria-checked={kind === k.value}
                      onClick={() => setKind(k.value)}
                      className={cn(
                        "rounded-md px-3 py-1.5 text-sm font-medium transition-colors",
                        kind === k.value
                          ? "bg-background text-foreground shadow-sm"
                          : "text-muted-foreground hover:text-foreground",
                      )}
                    >
                      {k.label}
                    </button>
                  ))}
                </div>
                <p className="text-muted-foreground text-xs">{active.hint}</p>
              </div>

              {kind === "ADJUSTMENT" && (
                <div className="space-y-2">
                  <Label>Direction</Label>
                  <div
                    role="radiogroup"
                    aria-label="Direction"
                    className="grid grid-cols-2 gap-2"
                  >
                    {(
                      [
                        { value: "remove", label: "Remove from balance" },
                        { value: "add", label: "Add to balance" },
                      ] as const
                    ).map((d) => (
                      <button
                        key={d.value}
                        type="button"
                        role="radio"
                        aria-checked={direction === d.value}
                        onClick={() => setDirection(d.value)}
                        className={cn(
                          "rounded-md px-3 py-2 text-sm font-medium transition-colors",
                          direction === d.value
                            ? d.value === "remove"
                              ? "bg-destructive/15 text-destructive"
                              : "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
                            : "bg-muted text-muted-foreground hover:text-foreground",
                        )}
                      >
                        {d.label}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className="space-y-2">
                <Label htmlFor="partner-credit-amount">Amount</Label>
                <div className="relative">
                  <Input
                    id="partner-credit-amount"
                    type="number"
                    inputMode="numeric"
                    step={1}
                    min={1}
                    placeholder={kind === "TOP_UP" ? "50000" : "2000"}
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    className="h-11 pr-16 text-lg tabular-nums"
                    required
                    autoFocus
                  />
                  <span className="text-muted-foreground pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-sm">
                    FCFA
                  </span>
                </div>
                {kind === "TOP_UP" && (
                  <div className="flex flex-wrap gap-1.5">
                    {QUICK_AMOUNTS.map((v) => (
                      <button
                        key={v}
                        type="button"
                        onClick={() => setAmount(String(v))}
                        className={cn(
                          "rounded-full px-3 py-1 text-xs font-medium tabular-nums transition-colors",
                          amount === String(v)
                            ? "bg-primary text-primary-foreground"
                            : "bg-muted text-muted-foreground hover:text-foreground",
                        )}
                      >
                        {v.toLocaleString("fr-FR")}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div className="space-y-2">
                <Label htmlFor="partner-credit-note">
                  Note
                  {kind === "TOP_UP" && (
                    <span className="text-muted-foreground font-normal">
                      {" "}
                      (optional)
                    </span>
                  )}
                </Label>
                <Input
                  id="partner-credit-note"
                  type="text"
                  placeholder={
                    kind === "TOP_UP"
                      ? "Transfer or receipt reference"
                      : "What this corrects"
                  }
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  maxLength={500}
                  required={kind === "ADJUSTMENT"}
                />
              </div>
            </form>
          </div>

          <section className="flex min-h-0 flex-col space-y-2">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold">Recent movements</h3>
              {onShowHistory && (
                <Button
                  type="button"
                  variant="link"
                  size="sm"
                  className="h-auto p-0"
                  onClick={() => {
                    handleOpenChange(false);
                    onShowHistory();
                  }}
                >
                  <History className="size-3.5" />
                  Full history
                </Button>
              )}
            </div>
            <RecentMovements entries={recent} loading={!data} />
          </section>
        </div>

        <DialogFooter className="mt-5 border-t p-4">
          <Button
            type="button"
            variant="outline"
            onClick={() => handleOpenChange(false)}
            disabled={isPending}
          >
            Cancel
          </Button>
          <Button
            type="submit"
            form="partner-credit-form"
            disabled={isPending || !amountValid || !noteValid}
          >
            {isPending
              ? "Saving…"
              : kind === "TOP_UP"
                ? amountValid
                  ? `Add ${formatFcfa(parsed)}`
                  : "Add credit"
                : amountValid
                  ? `${direction === "remove" ? "Remove" : "Add"} ${formatFcfa(parsed)}`
                  : "Save adjustment"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function RecentMovements({
  entries,
  loading,
}: Readonly<{ entries: PartnerWalletEntry[]; loading: boolean }>) {
  if (loading) {
    return (
      <div className="space-y-2">
        {Array.from({ length: 3 }, (_, i) => (
          <Skeleton key={i} className="h-9 w-full" />
        ))}
      </div>
    );
  }
  if (entries.length === 0) {
    return (
      <p className="text-muted-foreground bg-muted/40 rounded-md px-3 py-4 text-center text-xs">
        No movements yet.
      </p>
    );
  }
  return (
    <ul className="bg-muted/40 divide-border/60 max-h-[26rem] divide-y overflow-y-auto rounded-md">
      {entries.map((e) => {
        const incoming = e.amount > 0;
        const Icon = incoming ? ArrowDownLeft : ArrowUpRight;
        return (
          <li key={e.id} className="flex items-center gap-3 px-3 py-2">
            <span
              className={cn(
                "flex size-6 shrink-0 items-center justify-center rounded-full",
                incoming
                  ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
                  : "bg-muted text-muted-foreground",
              )}
            >
              <Icon className="size-3.5" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-xs font-medium">
                {e.service ? serviceLabel(e.service) : ENTRY_KIND_LABELS[e.kind]}
                {e.kind === "REFUND" && " · refund"}
              </span>
              <span className="text-muted-foreground block truncate text-[11px]">
                {format(new Date(e.createdAt), "d MMM, HH:mm")}
                {e.note && ` · ${e.note}`}
                {e.createdBy && ` · ${e.createdBy}`}
              </span>
            </span>
            <span
              className={cn(
                "shrink-0 text-xs font-semibold tabular-nums",
                incoming
                  ? "text-emerald-600 dark:text-emerald-400"
                  : "text-foreground",
              )}
            >
              {incoming ? "+" : ""}
              {formatFcfa(e.amount)}
            </span>
          </li>
        );
      })}
    </ul>
  );
}
