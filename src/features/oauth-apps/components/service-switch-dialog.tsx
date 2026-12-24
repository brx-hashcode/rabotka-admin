import { useEffect, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "#/components/ui/dialog";
import { Button } from "#/components/ui/button";
import { Switch } from "#/components/ui/switch";
import {
  updateOAuthApp,
  type OAuthApp,
} from "#/lib/api/oauth-apps-controller";
import {
  PARTNER_SERVICES,
  hasScope,
  withScope,
  type PartnerServiceScope,
} from "../partner-services";

type ServiceSwitchDialogProps = {
  app: OAuthApp;
  /** Which service; null when the dialog is closed. */
  scope: PartnerServiceScope | null;
  onOpenChange: (open: boolean) => void;
};

/** Turns one partner-API service (OTP, workers) on or off for an app. */
export function ServiceSwitchDialog({
  app,
  scope,
  onOpenChange,
}: Readonly<ServiceSwitchDialogProps>) {
  const queryClient = useQueryClient();
  const [enabled, setEnabled] = useState(false);
  const service = scope ? PARTNER_SERVICES[scope] : null;

  useEffect(() => {
    if (scope) setEnabled(hasScope(app.allowedScopes, scope));
  }, [scope, app.allowedScopes]);

  const { mutate, isPending } = useMutation({
    mutationFn: () =>
      updateOAuthApp(app.id, {
        allowedScopes: withScope(app.allowedScopes, scope ?? "", enabled),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin", "oauth-apps"] });
      if (service) toast.success(enabled ? service.on : service.off);
      onOpenChange(false);
    },
    onError: () => toast.error("Couldn't save. Try again."),
  });

  return (
    <Dialog open={scope !== null} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{service?.title}</DialogTitle>
          <DialogDescription>{service?.description(app.name)}</DialogDescription>
        </DialogHeader>

        <form
          className="space-y-4"
          onSubmit={(event) => {
            event.preventDefault();
            mutate();
          }}
        >
          <label className="flex items-center justify-between gap-4 text-sm">
            <span className="font-medium">On</span>
            <Switch checked={enabled} onCheckedChange={setEnabled} />
          </label>

          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="secondary"
              onClick={() => onOpenChange(false)}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={isPending}>
              {isPending ? "Saving…" : "Save"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
