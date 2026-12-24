import { Skeleton } from "#/components/ui/skeleton";
import { useWalletInfo } from "#/hooks/use-wallet-info";
import { formatFcfa } from "../format";

/** Where the revenue came from, over the window picked in the page header. */
export function WalletRevenueSources({
  windowLabel,
}: Readonly<{ windowLabel: string }>) {
  const { data, isLoading } = useWalletInfo();
  const total = data?.totalRevenue ?? 0;
  const unlock = data?.contactUnlockByMethod;
  const sessions = data?.interviewPractice?.count ?? 0;

  const sources = data
    ? [
        {
          label: "Contact unlocks",
          amount: data.revenueByType.contactUnlock,
          detail: unlock
            ? `${formatFcfa(unlock.mobileMoney)} by mobile money, ${formatFcfa(unlock.wallet)} from wallets`
            : null,
        },
        {
          label: "Interview practice",
          amount: data.interviewPractice?.amount ?? 0,
          detail: `${sessions} paid ${sessions === 1 ? "session" : "sessions"}`,
        },
        {
          label: "Late cancellation penalties",
          amount: data.revenueByType.penalty,
          detail: null,
        },
      ].sort((a, b) => b.amount - a.amount)
    : [];
  // The total also holds registration and job posting fees, which the API does
  // not break out: say so rather than let the rows quietly fall short.
  const incomplete = sources.reduce((sum, s) => sum + s.amount, 0) < total;

  return (
    <section aria-label="Revenue by source" className="min-w-0">
      <h2 className="font-semibold">Revenue by source</h2>
      <p className="text-muted-foreground text-sm first-letter:uppercase">
        {windowLabel}
      </p>
      {isLoading && <Skeleton className="mt-6 h-40 w-full" />}
      {!isLoading && !data && (
        <p className="text-muted-foreground mt-6 text-sm">
          The figures could not be loaded. Refresh to try again.
        </p>
      )}
      <ul className="mt-6 flex flex-col gap-6">
        {sources.map(({ label, amount, detail }) => (
          <li key={label}>
            <div className="flex items-baseline justify-between gap-4 text-sm">
              <span>{label}</span>
              <span className="font-medium whitespace-nowrap tabular-nums">
                {formatFcfa(amount)}
              </span>
            </div>
            <div className="bg-muted mt-2 h-1.5 overflow-hidden rounded-full">
              <div
                className="h-full rounded-full bg-[#2a78d6] dark:bg-[#3987e5]"
                style={{ width: `${total > 0 ? (amount / total) * 100 : 0}%` }}
              />
            </div>
            {detail && (
              <p className="text-muted-foreground mt-1.5 text-xs">{detail}</p>
            )}
          </li>
        ))}
      </ul>
      {incomplete && (
        <p className="text-muted-foreground mt-6 text-xs">
          The total also includes registration and job posting fees.
        </p>
      )}
    </section>
  );
}
