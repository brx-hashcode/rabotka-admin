import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from "recharts";
import { useQuery } from "@tanstack/react-query";
import {
  ChartContainer,
  ChartTooltip,
  type ChartConfig,
} from "#/components/ui/chart";
import { Skeleton } from "#/components/ui/skeleton";
import {
  getMonthlyRevenue,
  type MonthlyRevenuePoint,
} from "#/lib/api/wallet-controller";
import { formatFcfa, formatMonthLabel } from "../format";

const chartConfig = {
  revenue: {
    label: "Revenue",
    theme: { light: "#2a78d6", dark: "#3987e5" },
  },
} satisfies ChartConfig;

const compact = new Intl.NumberFormat("en", { notation: "compact" });

/** One style per axis: 10K / 20K once it reaches 10,000, in full below. */
const formatTick = (value: number, max: number) =>
  max >= 10_000 ? compact.format(value) : value.toLocaleString("en-US");

function MonthTooltip({
  active,
  payload,
}: Readonly<{
  active?: boolean;
  payload?: { payload?: MonthlyRevenuePoint }[];
}>) {
  const point = payload?.[0]?.payload;
  if (!active || !point) return null;
  return (
    <div className="bg-popover text-popover-foreground rounded-lg border px-3 py-2 text-xs shadow-md">
      <p className="text-muted-foreground">
        {formatMonthLabel(point.month)} {point.month.slice(0, 4)}
      </p>
      <p className="mt-0.5 text-sm font-medium">{formatFcfa(point.revenue)}</p>
    </div>
  );
}

export function WalletRevenueBarChart() {
  const year = new Date().getFullYear();
  const { data = [], isLoading, isError } = useQuery({
    queryKey: ["admin", "wallet", "monthly-revenue", year],
    queryFn: () => getMonthlyRevenue(year),
  });
  const max = Math.max(0, ...data.map((d) => d.revenue));

  let body = (
    <ChartContainer
      config={chartConfig}
      className="mt-6 aspect-auto! h-64 w-full"
    >
      <BarChart accessibilityLayer data={data} margin={{ left: 0, right: 0 }}>
        <CartesianGrid vertical={false} />
        <XAxis
          dataKey="month"
          tickFormatter={formatMonthLabel}
          tickLine={false}
          tickMargin={10}
          axisLine={false}
        />
        <YAxis
          width={44}
          tickCount={5}
          allowDecimals={false}
          tickFormatter={(value: number) => formatTick(value, max)}
          tickLine={false}
          axisLine={false}
        />
        <ChartTooltip
          cursor={{ fill: "var(--muted)", opacity: 0.5 }}
          content={<MonthTooltip />}
        />
        <Bar
          dataKey="revenue"
          fill="var(--color-revenue)"
          maxBarSize={24}
          radius={[4, 4, 0, 0]}
        />
      </BarChart>
    </ChartContainer>
  );
  if (isLoading) body = <Skeleton className="mt-6 h-64 w-full" />;
  else if (isError || max === 0) {
    body = (
      <p className="text-muted-foreground mt-6 flex h-64 items-center justify-center text-sm">
        {isError
          ? "The figures could not be loaded. Refresh to try again."
          : `No revenue in ${year} yet.`}
      </p>
    );
  }

  return (
    <section aria-label="Monthly revenue" className="min-w-0">
      <h2 className="font-semibold">Monthly revenue</h2>
      <p className="text-muted-foreground text-sm">FCFA, all of {year}</p>
      {body}
    </section>
  );
}
