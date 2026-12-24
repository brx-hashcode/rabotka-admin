import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useWalletStatsRange } from "#/hooks/use-wallet-stats-range";
import { getWalletInfo } from "#/lib/api/wallet-controller";

/** The Finance figures for the window picked in the page header. */
export function useWalletInfo() {
  const range = useWalletStatsRange();
  return useQuery({
    queryKey: ["admin", "wallet", "info", range],
    queryFn: () => getWalletInfo(range),
    placeholderData: keepPreviousData,
  });
}
