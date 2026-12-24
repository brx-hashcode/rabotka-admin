import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { IconDeviceMobile, IconDeviceTablet, IconLink } from "@tabler/icons-react";
import { toast } from "sonner";
import { Button } from "#/components/ui/button";
import { Badge } from "#/components/ui/badge";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "#/components/ui/alert-dialog";
import {
  linkThisPhone,
  listLinkedPhones,
  removeLinkedPhone,
  type LinkedPhone,
} from "#/lib/api/auth-controller";
import { friendlyError } from "#/lib/api/friendly-error";
import { countryName } from "#/lib/country-name";
import { useSocketStore } from "#/stores/use-socket-store";

const PHONES_KEY = ["admin", "phones"] as const;

/** A phone or tablet, iPads in desktop mode included (they report « Macintosh »). */
function isPhoneOrTablet(): boolean {
  const ua = navigator.userAgent;
  return /Android|iPhone|iPad|iPod|Mobile/i.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
}

function deviceName(phone: LinkedPhone): string {
  if (phone.browser && phone.os) return `${phone.browser} on ${phone.os}`;
  return phone.browser ?? phone.os ?? "Unknown phone";
}

const DATE = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric" });

function ago(iso: string): string {
  const minutes = Math.round((Date.now() - new Date(iso).getTime()) / 60_000);
  if (minutes < 2) return "just now";
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} h ago`;
  const days = Math.round(hours / 24);
  return days < 30 ? `${days} d ago` : DATE.format(new Date(iso));
}

/**
 * The phones linked to approve QR sign-ins: what each looked like when linked,
 * when it last approved, and a way to remove it. On a phone, this page can
 * also link the phone it is open on.
 */
export function LinkedPhones({ totpEnabled }: Readonly<{ totpEnabled: boolean }>) {
  const queryClient = useQueryClient();
  const { socket } = useSocketStore();
  const [removing, setRemoving] = useState<LinkedPhone | null>(null);
  const onPhone = isPhoneOrTablet();

  const { data, isLoading, isError } = useQuery({
    queryKey: PHONES_KEY,
    queryFn: listLinkedPhones,
  });
  const phones = data?.phones ?? [];
  const thisPhoneLinked = phones.some((p) => p.current);

  // Linked on the phone while this page is open on the computer: show it at once.
  useEffect(() => {
    if (!socket) return;
    const refresh = () => void queryClient.invalidateQueries({ queryKey: PHONES_KEY });
    socket.on("phones:changed", refresh);
    return () => {
      socket.off("phones:changed", refresh);
    };
  }, [socket, queryClient]);

  const link = useMutation({
    mutationFn: linkThisPhone,
    onSuccess: (result) => {
      queryClient.setQueryData(PHONES_KEY, result);
      toast.success("This phone is linked");
    },
    onError: (error) => toast.error(friendlyError(error, "Couldn't link this phone. Try again.")),
  });

  const remove = useMutation({
    mutationFn: (phone: LinkedPhone) => removeLinkedPhone(phone.id),
    onSuccess: (result) => {
      queryClient.setQueryData(PHONES_KEY, result);
      setRemoving(null);
      toast.success("Phone removed");
    },
    onError: (error) => toast.error(friendlyError(error, "Couldn't remove this phone. Try again.")),
  });

  // Nothing to show or do until two-step sign-in is on: the hint above says so.
  if (!totpEnabled && !isLoading && phones.length === 0) return null;

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm font-medium">Linked phones</p>
        {onPhone && totpEnabled && !thisPhoneLinked && !isLoading && (
          <Button size="sm" onClick={() => link.mutate()} disabled={link.isPending}>
            <IconLink className="size-4" />
            {link.isPending ? "Linking…" : "Link this phone"}
          </Button>
        )}
      </div>

      {isLoading && <div className="bg-muted h-16 animate-pulse rounded-lg" />}

      {isError && <p className="text-destructive text-sm">Couldn't load your linked phones.</p>}

      {!isLoading && !isError && phones.length === 0 && (
        <p className="text-muted-foreground rounded-lg border border-dashed p-4 text-sm">
          No phone linked yet. On your phone, sign in to the admin and tap « Link this phone »: here in My
          Profile, or on the page that opens the first time you scan a QR code.
        </p>
      )}

      {phones.length > 0 && (
        <ul className="divide-y rounded-lg border">
          {phones.map((phone) => {
            const place = [phone.city, countryName(phone.country)].filter(Boolean).join(", ");
            const Icon = /iPad|tablet/i.test(phone.os ?? "") ? IconDeviceTablet : IconDeviceMobile;
            return (
              <li key={phone.id} className="flex items-center gap-3 p-3">
                <Icon className="text-muted-foreground size-5 shrink-0" />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="truncate text-sm font-medium">{deviceName(phone)}</p>
                    {phone.current && (
                      <Badge variant="secondary" className="rounded-full px-2 py-0 text-[11px]">
                        This phone
                      </Badge>
                    )}
                  </div>
                  <p className="text-muted-foreground text-xs">
                    {[
                      place || null,
                      `Linked ${DATE.format(new Date(phone.linkedAt))}`,
                      phone.lastUsedAt ? `Last used ${ago(phone.lastUsedAt)}` : "Not used yet",
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </p>
                </div>
                <Button
                  size="sm"
                  variant="ghost"
                  className="text-destructive hover:text-destructive"
                  onClick={() => setRemoving(phone)}
                >
                  Remove
                </Button>
              </li>
            );
          })}
        </ul>
      )}

      <AlertDialog open={!!removing} onOpenChange={(open) => !open && setRemoving(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Remove this phone?</AlertDialogTitle>
            <AlertDialogDescription>
              {removing ? deviceName(removing) : ""} will no longer be able to approve your sign-ins. You can link
              it again later by signing in on it.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              disabled={remove.isPending}
              onClick={() => removing && remove.mutate(removing)}
            >
              {remove.isPending ? "Removing…" : "Remove"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
