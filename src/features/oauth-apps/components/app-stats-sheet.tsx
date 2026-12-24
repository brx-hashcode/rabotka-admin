import { useMemo, useState, type ReactNode } from "react";
import type { ColumnDef } from "@tanstack/react-table";
import {
  CartesianGrid,
  Label,
  Line,
  LineChart,
  PolarGrid,
  PolarRadiusAxis,
  RadialBar,
  RadialBarChart,
  XAxis,
} from "recharts";
import {
  ChevronFirst,
  ChevronLast,
  ChevronLeft,
  ChevronRight,
  Download,
  LogIn,
  MessageSquareLock,
  ShieldCheck,
  Users,
  Wallet,
} from "lucide-react";
import * as XLSX from "xlsx";

import { DataTable } from "#/components/table";
import { Badge } from "#/components/ui/badge";
import { Button } from "#/components/ui/button";
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "#/components/ui/chart";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "#/components/ui/dropdown-menu";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "#/components/ui/select";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "#/components/ui/sheet";
import { Skeleton } from "#/components/ui/skeleton";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "#/components/ui/tooltip";
import {
  useOAuthAppRequests,
  useOAuthAppStats,
  usePartnerWallet,
} from "#/hooks/use-oauth-app-activity";
import { formatFcfa } from "#/lib/api/business-plans-controller";
import { cn } from "#/lib/utils";
import type {
  OAuthApp,
  OAuthAppRequest,
  OAuthAppStats,
  PartnerApiCallKind,
} from "#/lib/api/oauth-apps-controller";
import {
  CALL_KIND_OPTIONS,
  callLabel,
  describeRequest,
  detailRows,
  type DetailRow,
  formatDuration,
  outcomeLabel,
} from "../activity-labels";
import { IDENTITY_CHECK_SCOPE } from "../identity-check";
import { OTP_SCOPE, WORKERS_SCOPE, hasScope } from "../partner-services";

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  app: OAuthApp;
};

const ALL_CALLS = "all";
const PAGE_SIZES = [10, 20, 50];

const timelineConfig = {
  signIns: { label: "Sign-ins", color: "var(--chart-1)" },
  identityChecks: { label: "Identity checks", color: "var(--chart-2)" },
  otpSent: { label: "Codes sent", color: "var(--chart-3)" },
  contacts: { label: "Contacts taken", color: "var(--chart-4)" },
} satisfies ChartConfig;

const TIMELINE_SERIES = [
  "signIns",
  "identityChecks",
  "otpSent",
  "contacts",
] as const;

const gaugeConfig = {
  approved: { label: "Approved", color: "var(--chart-2)" },
  other: { label: "Not approved", color: "var(--muted)" },
} satisfies ChartConfig;

function formatDateTime(value: string) {
  try {
    return new Date(value).toLocaleString(undefined, {
      dateStyle: "medium",
      timeStyle: "short",
    });
  } catch {
    return value;
  }
}

type Metric = {
  label: string;
  /** null while loading. */
  value: number | null;
  /** Shown as a share, e.g. 80 % — null when there is nothing to divide. */
  percent?: boolean;
  hint?: string;
};

/** "80 %" of `part / whole`, or null when `whole` is 0 or still loading. */
function share(part: number | undefined, whole: number | undefined) {
  if (part === undefined || whole === undefined) return null;
  return whole > 0 ? Math.round((part / whole) * 100) : null;
}

/**
 * One partner service: its name, whether this app has it switched on, and
 * three figures side by side. A service the app does not have stays on the
 * sheet, dimmed, so every app's sheet reads the same way.
 */
function ServiceStats({
  title,
  description,
  icon,
  enabled,
  loading,
  metrics,
}: Readonly<{
  title: string;
  description: string;
  icon: ReactNode;
  enabled: boolean;
  loading: boolean;
  metrics: readonly Metric[];
}>) {
  return (
    <section className="bg-card shadow-soft overflow-hidden rounded-lg">
      <header className="flex items-center gap-3 px-4 pt-4 pb-3">
        <span className="bg-muted text-foreground inline-flex size-9 shrink-0 items-center justify-center rounded-md">
          {icon}
        </span>
        <div className="min-w-0 flex-1">
          <h3 className="truncate text-sm font-semibold">{title}</h3>
          <p className="text-muted-foreground truncate text-xs">
            {description}
          </p>
        </div>
        {!enabled && (
          <Badge variant="secondary" className="shrink-0 font-normal">
            Not enabled
          </Badge>
        )}
      </header>
      <dl
        className={cn(
          "grid grid-cols-3 divide-x border-t",
          !enabled && "opacity-50",
        )}
      >
        {metrics.map((metric) => (
          <div key={metric.label} className="min-w-0 px-4 py-3">
            <dt className="text-muted-foreground truncate text-xs">
              {metric.label}
            </dt>
            <dd className="mt-1">
              {loading ? (
                <Skeleton className="h-7 w-14" />
              ) : (
                <span className="text-2xl font-semibold tabular-nums">
                  {metric.value === null
                    ? "—"
                    : metric.percent
                      ? `${metric.value} %`
                      : metric.value.toLocaleString()}
                </span>
              )}
            </dd>
            {metric.hint && (
              <p
                className="text-muted-foreground mt-0.5 truncate text-xs"
                title={metric.hint}
              >
                {metric.hint}
              </p>
            )}
          </div>
        ))}
      </dl>
    </section>
  );
}

/** The wallet line above the services: what is left and what went out. */
function WalletSummary({ app, open }: Readonly<{ app: OAuthApp; open: boolean }>) {
  const wallet = usePartnerWallet(app.id, { page: 1, limit: 1 }, open);
  const data = wallet.data;
  if (wallet.isError) return null;

  const figures = [
    { label: "Balance", value: data?.balance },
    { label: "Spent, last 30 days", value: data?.spent30d },
  ];
  return (
    <section className="bg-card shadow-soft flex flex-wrap items-center gap-x-8 gap-y-3 rounded-lg px-4 py-3">
      <span className="bg-muted text-foreground inline-flex size-9 shrink-0 items-center justify-center rounded-md">
        <Wallet className="size-4" />
      </span>
      {figures.map((figure) => (
        <div key={figure.label}>
          <p className="text-muted-foreground text-xs">{figure.label}</p>
          {figure.value === undefined ? (
            <Skeleton className="mt-1 h-6 w-24" />
          ) : (
            <p className="text-lg font-semibold tabular-nums">
              {formatFcfa(figure.value)}
            </p>
          )}
        </div>
      ))}
      {data?.isSandbox && (
        <p className="text-muted-foreground ml-auto text-xs">
          Sandbox app: every call is free.
        </p>
      )}
    </section>
  );
}

function makeColumns(): ColumnDef<OAuthAppRequest>[] {
  return [
    {
      id: "when",
      header: "When",
      cell: ({ row }) => (
        <span className="text-sm whitespace-nowrap">
          {formatDateTime(row.original.createdAt)}
        </span>
      ),
    },
    {
      id: "call",
      header: "Call",
      cell: ({ row }) => (
        <span className="text-sm font-medium">
          {callLabel(row.original.kind)}
        </span>
      ),
    },
    {
      id: "result",
      header: "Result",
      cell: ({ row }) => {
        const ok = row.original.outcome === "ok";
        return (
          <Badge
            title={`${row.original.statusCode} ${row.original.outcome}`}
            className={
              ok
                ? "border-transparent bg-emerald-500 text-white"
                : "border-transparent bg-rose-600 text-white"
            }
          >
            {outcomeLabel(row.original.outcome)}
          </Badge>
        );
      },
    },
    {
      id: "duration",
      header: "Time taken",
      cell: ({ row }) => (
        <span className="text-muted-foreground text-sm tabular-nums">
          {formatDuration(row.original.durationMs)}
        </span>
      ),
    },
    {
      id: "details",
      header: "Details",
      cell: ({ row }) => {
        const text = describeRequest(row.original);
        return (
          <TooltipProvider delayDuration={150}>
            <Tooltip>
              <TooltipTrigger asChild>
                <span className="text-muted-foreground block max-w-[320px] cursor-help truncate text-sm">
                  {text}
                </span>
              </TooltipTrigger>
              <TooltipContent
                side="left"
                // The shared tooltip is inverted for short hints; this panel
                // follows the theme like a popover, arrow included.
                className="bg-popover text-popover-foreground shadow-soft w-80 p-0 [&_svg]:bg-popover [&_svg]:fill-popover"
              >
                <RequestDetails item={row.original} />
              </TooltipContent>
            </Tooltip>
          </TooltipProvider>
        );
      },
    },
  ];
}

/** One labelled block of the tooltip: what was sent, or what came back. */
function DetailBlock({
  title,
  aside,
  rows,
  empty,
}: Readonly<{
  title: string;
  aside?: ReactNode;
  rows: DetailRow[];
  empty: string;
}>) {
  return (
    <div className="space-y-2 px-3 py-2.5">
      <div className="flex items-center justify-between gap-2">
        <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
          {title}
        </p>
        {aside}
      </div>
      {rows.length === 0 ? (
        <p className="text-muted-foreground text-xs">{empty}</p>
      ) : (
        <dl className="grid grid-cols-[7rem_1fr] gap-x-3 gap-y-1.5 text-xs">
          {rows.map((row) => (
            <div key={row.label} className="contents">
              <dt className="text-muted-foreground">{row.label}</dt>
              <dd
                className={`min-w-0 break-words font-medium ${row.mono ? "font-mono text-[11px] break-all" : ""}`}
              >
                {row.value}
              </dd>
            </div>
          ))}
        </dl>
      )}
    </div>
  );
}

/** The tooltip body: the request and the answer, as labelled fields. */
function RequestDetails({ item }: Readonly<{ item: OAuthAppRequest }>) {
  const ok = item.outcome === "ok";
  return (
    <div className="divide-border divide-y text-left">
      <div className="px-3 py-2.5">
        <p className="text-sm font-semibold">{callLabel(item.kind)}</p>
        <p className="text-muted-foreground text-xs">
          {formatDateTime(item.createdAt)} · {formatDuration(item.durationMs)}
        </p>
      </div>
      <DetailBlock
        title="What the partner sent"
        rows={detailRows(item.request)}
        empty="Nothing besides the app's sign-in details."
      />
      <DetailBlock
        title="What Rabotka answered"
        aside={
          <span
            className={`shrink-0 rounded px-1.5 py-0.5 text-[11px] font-semibold text-white tabular-nums ${ok ? "bg-emerald-500" : "bg-rose-600"}`}
          >
            {item.statusCode} · {ok ? "OK" : "Refused"}
          </span>
        }
        rows={
          ok
            ? detailRows(item.response)
            : [
                { label: "Result", value: outcomeLabel(item.outcome) },
                ...detailRows(item.response),
              ]
        }
        empty="No details returned."
      />
    </div>
  );
}

function Pagination({
  total,
  page,
  pageSize,
  onPageChange,
  onPageSizeChange,
}: Readonly<{
  total: number;
  page: number;
  pageSize: number;
  onPageChange: (page: number) => void;
  onPageSizeChange: (size: number) => void;
}>) {
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const start = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const end = Math.min(page * pageSize, total);

  return (
    <div className="flex w-full flex-wrap items-center justify-between gap-x-6 gap-y-2 py-3">
      <p className="text-muted-foreground text-sm tabular-nums">
        {total === 0 ? "No results" : `Showing ${start}–${end} of ${total}`}
      </p>
      <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
        <div className="flex items-center gap-2">
          <span className="text-sm font-medium">Rows per page</span>
          <Select
            value={String(pageSize)}
            onValueChange={(value) => onPageSizeChange(Number(value))}
          >
            <SelectTrigger className="h-8 w-20">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {PAGE_SIZES.map((size) => (
                <SelectItem key={size} value={String(size)}>
                  {size}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="flex items-center gap-1">
          <span className="text-sm font-medium whitespace-nowrap tabular-nums">
            Page {page} of {totalPages}
          </span>
          <Button
            variant="ghost"
            size="icon"
            aria-label="First page"
            onClick={() => onPageChange(1)}
            disabled={page <= 1}
          >
            <ChevronFirst className="size-4" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            aria-label="Previous page"
            onClick={() => onPageChange(page - 1)}
            disabled={page <= 1}
          >
            <ChevronLeft className="size-4" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            aria-label="Next page"
            onClick={() => onPageChange(page + 1)}
            disabled={page >= totalPages}
          >
            <ChevronRight className="size-4" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            aria-label="Last page"
            onClick={() => onPageChange(totalPages)}
            disabled={page >= totalPages}
          >
            <ChevronLast className="size-4" />
          </Button>
        </div>
      </div>
    </div>
  );
}

function GaugeLabel({
  viewBox,
  share,
}: Readonly<{ viewBox?: unknown; share: number | null }>) {
  const polar = viewBox as { cx?: unknown; cy?: unknown } | undefined;
  if (typeof polar?.cx !== "number" || typeof polar?.cy !== "number") {
    return null;
  }
  const { cx, cy } = polar;
  return (
    <text x={cx} y={cy} textAnchor="middle" dominantBaseline="middle">
      <tspan x={cx} y={cy} className="fill-foreground text-3xl font-bold">
        {share === null ? "—" : `${Math.round(share * 100)}%`}
      </tspan>
      <tspan x={cx} y={cy + 22} className="fill-muted-foreground text-sm">
        approved
      </tspan>
    </text>
  );
}

export function AppStatsSheet({ open, onOpenChange, app }: Readonly<Props>) {
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [kind, setKind] = useState<PartnerApiCallKind | undefined>();

  const stats = useOAuthAppStats(app.id, open);
  const requests = useOAuthAppRequests(
    app.id,
    { page, limit: pageSize, kind },
    open,
  );
  const columns = useMemo(() => makeColumns(), []);

  const data = stats.data;
  const finished = data
    ? data.identityChecks.completed + data.identityChecks.notCompleted
    : 0;
  const approvedShare =
    data && finished > 0 ? data.identityChecks.completed / finished : null;
  const gaugeData = [
    {
      approved: data?.identityChecks.completed ?? 0,
      // An empty gauge still needs something to draw.
      other: finished > 0 ? (data?.identityChecks.notCompleted ?? 0) : 1,
    },
  ];

  const rows = requests.data?.data ?? [];
  const exportDisabled = !data || requests.isLoading;
  const fileBase = `partner-activity-${slug(app.name)}-${new Date()
    .toISOString()
    .slice(0, 10)}`;

  function exportCsv() {
    if (!data) return;
    download(`${fileBase}.csv`, toCsv(app, data, rows));
  }

  function exportXlsx() {
    if (!data) return;
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(
      wb,
      XLSX.utils.aoa_to_sheet([["Figure", "Value"], ...summaryRows(app, data)]),
      "Summary",
    );
    XLSX.utils.book_append_sheet(
      wb,
      XLSX.utils.json_to_sheet(rows.map(requestRow)),
      "Requests",
    );
    XLSX.writeFile(wb, `${fileBase}.xlsx`, { compression: true });
  }

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="flex w-full flex-col overflow-hidden sm:max-w-5xl">
        <SheetHeader className="shrink-0">
          <SheetTitle>Partner app activity</SheetTitle>
          <SheetDescription className="mt-0 flex items-center justify-between gap-4">
            <span className="text-primary text-2xl font-semibold">
              {app.name}
            </span>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="secondary" disabled={exportDisabled}>
                  <Download className="size-4" />
                  Export
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-44">
                <DropdownMenuItem onSelect={exportCsv}>
                  Download CSV
                </DropdownMenuItem>
                <DropdownMenuItem onSelect={exportXlsx}>
                  Download Excel
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </SheetDescription>
        </SheetHeader>

        <div className="flex-1 overflow-y-auto">
          <div className="space-y-6 p-4">
            {stats.isError && (
              <p className="text-destructive bg-destructive/5 rounded-lg p-4 text-sm">
                Couldn't load this app's figures. Close the drawer and try
                again.
              </p>
            )}

            <WalletSummary app={app} open={open} />

            <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
              <ServiceStats
                title="Login with Rabotka"
                description="People signing in with their Rabotka account"
                icon={<LogIn className="size-4" />}
                enabled={app.redirectUris.length > 0}
                loading={!data}
                metrics={[
                  {
                    label: "Sign-ins",
                    value: data?.signIns ?? null,
                    hint: "Last 90 days",
                  },
                  {
                    label: "Connected",
                    value: data?.connectedPeople ?? null,
                    hint: "Signed in right now",
                  },
                  {
                    label: "Verified",
                    value: data?.verifiedConnected ?? null,
                    hint:
                      share(data?.verifiedConnected, data?.connectedPeople) ===
                      null
                        ? "Identity checked by us"
                        : `${share(data?.verifiedConnected, data?.connectedPeople)} % of connected`,
                  },
                ]}
              />

              <ServiceStats
                title="Identity check (KYC)"
                description="Requests to confirm who someone is"
                icon={<ShieldCheck className="size-4" />}
                enabled={hasScope(app.allowedScopes, IDENTITY_CHECK_SCOPE)}
                loading={!data}
                metrics={[
                  {
                    label: "Requested",
                    value: data?.identityChecks.total ?? null,
                    hint: data
                      ? `${data.identityChecks.pending} waiting`
                      : undefined,
                  },
                  {
                    label: "Approved",
                    value: data?.identityChecks.completed ?? null,
                    hint: data
                      ? `${data.identityChecks.notCompleted} not completed`
                      : undefined,
                  },
                  {
                    label: "Verified identity",
                    value: data?.verifiedByCheck ?? null,
                    hint: "Checked by our team",
                  },
                ]}
              />

              <ServiceStats
                title="OTP codes"
                description="WhatsApp codes sent for this app"
                icon={<MessageSquareLock className="size-4" />}
                enabled={hasScope(app.allowedScopes, OTP_SCOPE)}
                loading={!data}
                metrics={[
                  {
                    label: "Codes sent",
                    value: data?.otp?.sent ?? null,
                    hint: "Last 90 days",
                  },
                  {
                    label: "Verified",
                    value: data?.otp?.verified ?? null,
                    hint: "Right code typed back",
                  },
                  {
                    label: "Success rate",
                    value: share(data?.otp?.verified, data?.otp?.sent),
                    percent: true,
                    hint: "Verified ÷ sent",
                  },
                ]}
              />

              <ServiceStats
                title="Worker directory"
                description="Worker searches and contacts taken"
                icon={<Users className="size-4" />}
                enabled={hasScope(app.allowedScopes, WORKERS_SCOPE)}
                loading={!data}
                metrics={[
                  {
                    label: "Searches",
                    value: data?.workers?.searches ?? null,
                    hint: "Last 90 days",
                  },
                  {
                    label: "Profiles viewed",
                    value: data?.workers?.profilesViewed ?? null,
                    hint: "Last 90 days",
                  },
                  {
                    label: "Contacts taken",
                    value: data?.workers?.contacts ?? null,
                    hint: "Each paid once",
                  },
                ]}
              />
            </div>

            {stats.isLoading ? (
              <div className="grid grid-cols-1 gap-4 xl:grid-cols-[2fr_1fr]">
                <Skeleton className="h-[320px] rounded-lg" />
                <Skeleton className="h-[320px] rounded-lg" />
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4 xl:grid-cols-[2fr_1fr]">
                <section className="bg-card shadow-soft space-y-3 rounded-lg p-4">
                  <div>
                    <h3 className="font-semibold">Activity (last 30 days)</h3>
                    <p className="text-muted-foreground text-sm">
                      Sign-ins, identity checks, codes sent and contacts
                      taken per day.
                    </p>
                  </div>
                  <ChartContainer
                    config={timelineConfig}
                    className="aspect-auto h-[260px] w-full"
                  >
                    <LineChart
                      accessibilityLayer
                      data={data?.timeline ?? []}
                      margin={{ left: 12, right: 12 }}
                    >
                      <CartesianGrid vertical={false} />
                      <XAxis
                        dataKey="date"
                        tickLine={false}
                        axisLine={false}
                        tickMargin={8}
                        tickFormatter={(value: string) =>
                          new Date(value).toLocaleDateString(undefined, {
                            month: "short",
                            day: "numeric",
                          })
                        }
                      />
                      <ChartTooltip
                        cursor={false}
                        content={<ChartTooltipContent />}
                      />
                      {TIMELINE_SERIES.map((series) => (
                        <Line
                          key={series}
                          dataKey={series}
                          type="monotone"
                          stroke={`var(--color-${series})`}
                          strokeWidth={2}
                          dot={false}
                        />
                      ))}
                    </LineChart>
                  </ChartContainer>
                </section>

                <section className="bg-card shadow-soft space-y-3 rounded-lg p-4">
                  <div>
                    <h3 className="font-semibold">Identity check answers</h3>
                    <p className="text-muted-foreground text-sm">
                      Share of finished checks the person approved.
                    </p>
                  </div>
                  <ChartContainer
                    config={gaugeConfig}
                    className="mx-auto aspect-square max-h-[240px]"
                  >
                    <RadialBarChart
                      data={gaugeData}
                      innerRadius={70}
                      outerRadius={110}
                      startAngle={90}
                      endAngle={-270}
                    >
                      <PolarGrid
                        gridType="circle"
                        radialLines={false}
                        stroke="none"
                        polarRadius={[86, 74]}
                        className="first:fill-muted last:fill-background"
                      />
                      <RadialBar
                        dataKey="approved"
                        stackId="gauge"
                        fill="var(--color-approved)"
                        cornerRadius={10}
                      />
                      <RadialBar
                        dataKey="other"
                        stackId="gauge"
                        fill="var(--color-other)"
                        cornerRadius={10}
                      />
                      <PolarRadiusAxis
                        tick={false}
                        tickLine={false}
                        axisLine={false}
                      >
                        <Label content={<GaugeLabel share={approvedShare} />} />
                      </PolarRadiusAxis>
                    </RadialBarChart>
                  </ChartContainer>
                </section>
              </div>
            )}

            <section className="space-y-3">
              <div className="flex flex-wrap items-end justify-between gap-3">
                <div className="space-y-1">
                  <h3 className="font-semibold">
                    Requests from the partner's server
                  </h3>
                  <p className="text-muted-foreground text-sm">
                    What the partner asked for and what Rabotka answered,
                    newest first. Kept for 90 days. Hover a line for the
                    details.
                  </p>
                </div>
                <Select
                  value={kind ?? ALL_CALLS}
                  onValueChange={(value) => {
                    setKind(
                      value === ALL_CALLS
                        ? undefined
                        : (value as PartnerApiCallKind),
                    );
                    setPage(1);
                  }}
                >
                  <SelectTrigger className="w-60">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={ALL_CALLS}>All calls</SelectItem>
                    {CALL_KIND_OPTIONS.map((option) => (
                      <SelectItem key={option.value} value={option.value}>
                        {option.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {requests.isError ? (
                <p className="text-destructive bg-destructive/5 rounded-lg p-4 text-sm">
                  Couldn't load the requests. Close the drawer and try again.
                </p>
              ) : (
                <DataTable
                  data={rows}
                  columns={columns}
                  isLoading={requests.isLoading}
                  getRowId={(row) => row.id}
                  emptyMessage="No requests from this app yet."
                  footer={
                    <Pagination
                      total={requests.data?.total ?? 0}
                      page={page}
                      pageSize={pageSize}
                      onPageChange={setPage}
                      onPageSizeChange={(size) => {
                        setPageSize(size);
                        setPage(1);
                      }}
                    />
                  }
                />
              )}
            </section>
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
}

function summaryRows(app: OAuthApp, data: OAuthAppStats): (string | number)[][] {
  return [
    ["Partner app", app.name],
    ["Sign-ins", data.signIns],
    ["Identity checks", data.identityChecks.total],
    ["Identity checks completed", data.identityChecks.completed],
    ["Identity checks not completed", data.identityChecks.notCompleted],
    ["Identity checks waiting", data.identityChecks.pending],
    ["People signed in", data.connectedPeople],
    ["Verified people signed in", data.verifiedConnected],
    ["Identity checks verified", data.verifiedByCheck],
    ["OTP codes sent (90 days)", data.otp?.sent ?? ""],
    ["OTP codes verified (90 days)", data.otp?.verified ?? ""],
    ["Worker searches (90 days)", data.workers?.searches ?? ""],
    ["Worker profiles viewed (90 days)", data.workers?.profilesViewed ?? ""],
    ["Worker contacts taken", data.workers?.contacts ?? ""],
  ];
}

function requestRow(row: OAuthAppRequest) {
  return {
    When: row.createdAt,
    Call: callLabel(row.kind),
    Result: outcomeLabel(row.outcome),
    "Status code": row.statusCode,
    "Time taken (ms)": row.durationMs,
    Details: describeRequest(row),
  };
}

function toCsv(
  app: OAuthApp,
  data: OAuthAppStats,
  rows: OAuthAppRequest[],
): string {
  const line = (values: (string | number)[]) =>
    `${values
      .map((value) => {
        const text = String(value);
        return /[",\n\r]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
      })
      .join(",")}\n`;

  const summary = [line(["Figure", "Value"]), ...summaryRows(app, data).map(line)];
  const header = line(Object.keys(requestRow(rows[0] ?? emptyRow())));
  const body = rows.map((row) => line(Object.values(requestRow(row))));
  return [...summary, "\n", header, ...body].join("");
}

function emptyRow(): OAuthAppRequest {
  return {
    id: "",
    kind: "TOKEN",
    statusCode: 0,
    outcome: "ok",
    durationMs: 0,
    request: {},
    response: {},
    createdAt: "",
  };
}

function download(filename: string, contents: string) {
  const url = URL.createObjectURL(
    new Blob([contents], { type: "text/csv;charset=utf-8" }),
  );
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

function slug(value: string) {
  return value
    .trim()
    .toLowerCase()
    .replaceAll(/[^a-z0-9]+/g, "-")
    .replaceAll(/(^-|-$)+/g, "")
    .slice(0, 60);
}
