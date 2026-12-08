import type { ReactNode } from "react";

import {
  Card,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "#/components/ui/card";
import { cn } from "#/lib/utils";

const nf = (n: number) => n.toLocaleString();

export type BreakdownItem = {
  key: string;
  label: string;
  count: number;
  /** The dot and bar colour, a `bg-*` class. */
  dot: string;
  /** The filter value a click applies; none: the row only reads. */
  filter?: string;
};

/**
 * A card that splits one total into parts: a headline, a stacked bar, and each
 * part with its count. A part with a `filter` filters the table below on click;
 * a second click clears it.
 */
export function BreakdownCard({
  title,
  headline,
  unit,
  items,
  active,
  onPick,
  pickedTitle = "Show everything",
}: Readonly<{
  title: string;
  headline: ReactNode;
  unit?: string;
  items: BreakdownItem[];
  /** The filter's current values: a part shows as picked when it's the only one. */
  active: string[];
  onPick: (value: string) => void;
  /** A picked part's tooltip: what a second click does. */
  pickedTitle?: string;
}>) {
  const total = items.reduce((sum, i) => sum + i.count, 0);
  const share = (n: number) => (total ? n / total : 0);
  return (
    <Card className="@container/card">
      <CardHeader>
        <CardDescription>{title}</CardDescription>
        <CardTitle className="text-4xl font-bold tabular-nums">
          {headline}
          {unit ? (
            <span className="text-muted-foreground ml-2 text-sm font-normal">
              {unit}
            </span>
          ) : null}
        </CardTitle>
      </CardHeader>
      <CardFooter className="flex-col items-stretch gap-2.5 text-sm">
        {/* The parts as one bar, in the list's order and colours. */}
        <div
          className="bg-muted flex h-2 w-full overflow-hidden rounded-full"
          aria-hidden
        >
          {items.map((i) =>
            i.count > 0 ? (
              <span
                key={i.key}
                className={i.dot}
                style={{ width: `${share(i.count) * 100}%` }}
              />
            ) : null,
          )}
        </div>
        {items.length === 0 ? (
          <p className="text-muted-foreground">Nothing yet</p>
        ) : (
          <ul className="grid grid-cols-2 gap-x-3 gap-y-1">
            {items.map((i) => {
              const row = (
                <>
                  <span className={cn("size-2 shrink-0 rounded-full", i.dot)} />
                  <span className="text-muted-foreground min-w-0 flex-1 truncate">
                    {i.label}
                  </span>
                  <span className="tabular-nums">{nf(i.count)}</span>
                </>
              );
              const filter = i.filter;
              if (filter == null) {
                return (
                  <li
                    key={i.key}
                    className="flex items-center gap-1.5 px-1.5 py-0.5"
                  >
                    {row}
                  </li>
                );
              }
              const on = active.length === 1 && active[0] === filter;
              return (
                <li key={i.key}>
                  <button
                    type="button"
                    aria-pressed={on}
                    title={on ? pickedTitle : `Show only « ${i.label} »`}
                    onClick={() => onPick(filter)}
                    className={cn(
                      "hover:bg-muted flex w-full items-center gap-1.5 rounded-md px-1.5 py-0.5 text-left",
                      on && "bg-muted font-medium",
                    )}
                  >
                    {row}
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </CardFooter>
    </Card>
  );
}
