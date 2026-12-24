import type { ReactNode } from "react";
import { useQueryStates } from "nuqs";
import { Skeleton } from "#/components/ui/skeleton";
import { useWalletInfo } from "#/hooks/use-wallet-info";
import { useWalletStatsRange } from "#/hooks/use-wallet-stats-range";
import { walletPaymentsParsers } from "#/hooks/wallet-query-parsers";
import { formatFcfa } from "../format";

type PaymentStatus = "COMPLETED" | "PENDING" | "FAILED";

function PaymentCount({
  label,
  title,
  value,
  onClick,
}: Readonly<{ label: string; title: string; value: ReactNode; onClick: () => void }>) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={title}
      className="group focus-visible:ring-ring cursor-pointer rounded-sm text-left outline-none focus-visible:ring-2 focus-visible:ring-offset-4 focus-visible:ring-offset-background"
    >
      <span className="text-muted-foreground block text-sm">{label}</span>
      <span className="mt-1 block text-2xl font-semibold underline-offset-4 group-hover:underline">
        {value}
      </span>
    </button>
  );
}

/**
 * The headline figures as one plain strip: what was earned, then how the
 * payments went. Each count opens the payments behind it in the table below.
 */
export function WalletSummary({
  onShowPayments,
}: Readonly<{ onShowPayments: () => void }>) {
  const { data, isLoading } = useWalletInfo();
  const range = useWalletStatsRange();
  const [, setTable] = useQueryStates(walletPaymentsParsers);

  const showPayments = (status: PaymentStatus) => {
    // The window follows, and other filters are cleared, so the rows listed
    // are the ones that were counted.
    void setTable({
      page: 1,
      q: null,
      pay_type: null,
      pay_method: null,
      pay_status: [status],
      created_from: range.created_from ?? null,
      created_to: range.created_to ?? null,
    });
    onShowPayments();
  };

  // A dash when the request failed: 0 would read as a real figure.
  const show = (value: string | number | undefined) =>
    isLoading ? <Skeleton className="h-8 w-16" /> : (value ?? "–");
  const topUps = data?.walletTopUps.amount ?? 0;

  return (
    <section
      aria-label="Summary"
      className="text-foreground flex flex-wrap items-end justify-between gap-x-16 gap-y-6"
    >
      <div>
        <p className="text-muted-foreground text-sm">Total revenue</p>
        <div className="mt-1 text-4xl font-semibold tracking-tight sm:text-5xl">
          {isLoading ? (
            <Skeleton className="h-12 w-56" />
          ) : data ? (
            formatFcfa(data.totalRevenue)
          ) : (
            "–"
          )}
        </div>
        {topUps > 0 && (
          <p className="text-muted-foreground mt-2 text-sm">
            Wallet top-ups are deposits, not counted: {formatFcfa(topUps)}
          </p>
        )}
      </div>
      <div className="flex gap-10 sm:gap-14">
        <PaymentCount
          label="Completed payments"
          title="Show completed payments"
          value={show(data?.completedPaymentsCount)}
          onClick={() => showPayments("COMPLETED")}
        />
        <PaymentCount
          label="Pending"
          title="Show pending payments"
          value={show(data?.pendingCount)}
          onClick={() => showPayments("PENDING")}
        />
        <PaymentCount
          label="Failed"
          title="Show failed payments"
          value={show(data?.failedCount)}
          onClick={() => showPayments("FAILED")}
        />
      </div>
    </section>
  );
}
