import { Children, useState, useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  IconBell,
  IconDeviceDesktop,
  IconDeviceMobile,
  IconMail,
  IconMoon,
  IconShieldCheck,
  IconShieldLock,
  IconSun,
} from "@tabler/icons-react";

import { toast } from "sonner";
import { useAdminProfile } from "#/hooks/use-admin-profile";
import { useTheme } from "#/components/theme-provider";
import { Avatar, AvatarFallback } from "#/components/ui/avatar";
import { Button } from "#/components/ui/button";
import { Input } from "#/components/ui/input";
import { Switch } from "#/components/ui/switch";
import { Card, CardContent } from "#/components/ui/card";
import { Badge } from "#/components/ui/badge";
import { totpSetup, totpEnable, totpDisable } from "#/lib/api/auth-controller";
import { friendlyError } from "#/lib/api/friendly-error";
import { TEAM_ROLE_LABELS, labelOf } from "#/lib/status-labels";
import { cn } from "#/lib/utils";

/** One block of settings: what it is on the left, its controls on the right. */
function Section({
  title,
  description,
  children,
}: Readonly<{ title: string; description: string; children: React.ReactNode }>) {
  return (
    <section className="grid gap-4 border-t pt-8 lg:grid-cols-[minmax(0,260px)_1fr] lg:gap-10">
      <div>
        <h2 className="text-base font-semibold">{title}</h2>
        <p className="text-muted-foreground mt-1 text-sm">{description}</p>
      </div>
      <div className="min-w-0">{children}</div>
    </section>
  );
}

/** A row inside a settings card: icon, label and hint, then its control. */
function SettingRow({
  icon,
  title,
  hint,
  badge,
  action,
  children,
}: Readonly<{
  icon: React.ReactNode;
  title: string;
  hint: string;
  badge?: React.ReactNode;
  action?: React.ReactNode;
  children?: React.ReactNode;
}>) {
  // `{cond && <X/>}` children arrive as an array of `false` when nothing shows.
  const hasBody = Children.toArray(children).length > 0;
  return (
    <div className="p-5">
      <div className="flex items-start gap-4">
        <span className="bg-muted text-muted-foreground flex size-10 shrink-0 items-center justify-center rounded-lg">
          {icon}
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <p className="text-sm font-medium">{title}</p>
            {badge}
          </div>
          <p className="text-muted-foreground mt-0.5 text-sm">{hint}</p>
        </div>
        {action && <div className="shrink-0 self-center">{action}</div>}
      </div>
      {hasBody && <div className="mt-5 sm:pl-14">{children}</div>}
    </div>
  );
}

function StatusBadge({ on, onLabel, offLabel }: Readonly<{ on: boolean; onLabel: string; offLabel: string }>) {
  return (
    <Badge
      variant="secondary"
      className={cn(
        "rounded-full px-2 py-0 text-[11px] font-medium",
        on ? "bg-primary/15 text-primary" : "text-muted-foreground",
      )}
    >
      {on ? onLabel : offLabel}
    </Badge>
  );
}

function CodeInput({ value, onChange }: Readonly<{ value: string; onChange: (value: string) => void }>) {
  return (
    <Input
      type="text"
      inputMode="numeric"
      autoComplete="one-time-code"
      placeholder="000000"
      maxLength={6}
      value={value}
      onChange={(e) => onChange(e.target.value.replaceAll(/\D/g, ""))}
      className="max-w-56 text-center font-mono text-xl tracking-widest"
      autoFocus
    />
  );
}

type TotpPhase = "idle" | "setup" | "disable" | "loading";

/** Two-step sign-in, and the QR sign-in that depends on it. */
function SecurityCard({ totpEnabled, onChanged }: Readonly<{ totpEnabled: boolean; onChanged: () => void }>) {
  const [phase, setPhase] = useState<TotpPhase>("idle");
  const [qrDataUrl, setQrDataUrl] = useState("");
  const [secret, setSecret] = useState("");
  const [code, setCode] = useState("");
  const [error, setError] = useState("");

  function reset() {
    setPhase("idle");
    setCode("");
    setError("");
  }

  async function handleStartSetup() {
    setPhase("loading");
    setError("");
    try {
      const result = await totpSetup();
      setQrDataUrl(result.qrDataUrl);
      setSecret(result.secret);
      setPhase("setup");
    } catch (err: unknown) {
      setError(friendlyError(err, "Couldn't start the two-step sign-in setup. Try again."));
      setPhase("idle");
    }
  }

  async function handleEnable() {
    setError("");
    try {
      await totpEnable(code);
      toast.success("Two-step sign-in is on");
      reset();
      onChanged();
    } catch (err: unknown) {
      setError(friendlyError(err, "That code isn't right. Check it and try again."));
    }
  }

  async function handleDisable() {
    setError("");
    try {
      await totpDisable(code);
      toast.success("Two-step sign-in is off");
      reset();
      onChanged();
    } catch (err: unknown) {
      setError(friendlyError(err, "That code isn't right. Check it and try again."));
    }
  }

  const totpAction =
    phase === "idle" ? (
      <Button
        size="sm"
        variant={totpEnabled ? "outline" : "default"}
        onClick={() => (totpEnabled ? setPhase("disable") : void handleStartSetup())}
      >
        {totpEnabled ? "Turn off" : "Turn on"}
      </Button>
    ) : undefined;

  return (
    <Card className="gap-0 divide-y py-0">
      <SettingRow
        icon={<IconShieldLock className="size-5" />}
        title="Two-step sign-in"
        badge={<StatusBadge on={totpEnabled} onLabel="On" offLabel="Off" />}
        hint={
          totpEnabled
            ? "Signing in asks for the code we email you, then a code from your code app."
            : "Add a code from a code app (Google Authenticator, Authy) to every sign-in."
        }
        action={totpAction}
      >
        {phase === "loading" && (
          <div className="text-muted-foreground flex items-center gap-2 text-sm">
            <div className="border-muted border-t-foreground size-4 animate-spin rounded-full border-2" />
            Setting up…
          </div>
        )}

        {phase === "idle" && !!error && <p className="text-destructive text-sm">{error}</p>}

        {phase === "setup" && qrDataUrl && (
          <div className="flex flex-col gap-5 sm:flex-row sm:items-start">
            <img
              src={qrDataUrl}
              alt="QR code for your code app"
              className="size-40 shrink-0 rounded-lg border bg-white p-2"
            />
            <div className="flex min-w-0 flex-col gap-3">
              <p className="text-muted-foreground text-sm">
                Scan this code with your code app, then enter the 6-digit code it shows.
              </p>
              <p className="text-muted-foreground text-xs break-all">
                Can't scan? Type this key in the app:{" "}
                <span className="text-foreground font-mono font-medium">{secret}</span>
              </p>
              <CodeInput value={code} onChange={setCode} />
              {error && <p className="text-destructive text-sm">{error}</p>}
              <div className="flex gap-2">
                <Button variant="outline" size="sm" onClick={reset}>
                  Cancel
                </Button>
                <Button size="sm" disabled={code.length !== 6} onClick={() => void handleEnable()}>
                  Turn on
                </Button>
              </div>
            </div>
          </div>
        )}

        {phase === "disable" && (
          <div className="flex flex-col gap-3">
            <p className="text-muted-foreground text-sm">
              Enter the code your code app shows now. Signing in will need only the emailed code, and QR sign-in
              stops working.
            </p>
            <CodeInput value={code} onChange={setCode} />
            {error && <p className="text-destructive text-sm">{error}</p>}
            <div className="flex gap-2">
              <Button variant="outline" size="sm" onClick={reset}>
                Cancel
              </Button>
              <Button
                variant="destructive"
                size="sm"
                disabled={code.length !== 6}
                onClick={() => void handleDisable()}
              >
                Turn off
              </Button>
            </div>
          </div>
        )}
      </SettingRow>

      <SettingRow
        icon={<IconDeviceMobile className="size-5" />}
        title="Sign in with your phone"
        badge={<StatusBadge on={totpEnabled} onLabel="Available" offLabel="Needs two-step sign-in" />}
        hint={
          totpEnabled
            ? "Any phone where you're signed in to the admin can approve your sign-ins. There's nothing to link."
            : "Turn on two-step sign-in above to approve sign-ins from a phone where you're signed in to the admin."
        }
      >
        {totpEnabled && (
          <ol className="text-muted-foreground flex flex-col gap-2 text-sm">
            {[
              "To use a phone, open the admin in its browser and sign in as usual, once.",
              "On a computer, choose « Sign in with QR code » on the sign-in page and scan it with that phone.",
              "Check the phone names the right browser, tap Approve, then enter your code-app code on the computer.",
            ].map((step, i) => (
              <li key={step} className="flex gap-3">
                <span className="bg-muted text-foreground flex size-5 shrink-0 items-center justify-center rounded-full text-xs font-medium">
                  {i + 1}
                </span>
                {step}
              </li>
            ))}
            <li className="pl-8 text-xs">To stop a phone approving, sign out of the admin on it.</li>
          </ol>
        )}
      </SettingRow>
    </Card>
  );
}

type ThemeChoice = "light" | "dark" | "system";

const THEME_CHOICES: ReadonlyArray<{ value: ThemeChoice; label: string; icon: React.ReactNode }> = [
  { value: "light", label: "Light", icon: <IconSun className="size-4" /> },
  { value: "dark", label: "Dark", icon: <IconMoon className="size-4" /> },
  { value: "system", label: "System", icon: <IconDeviceDesktop className="size-4" /> },
];

export default function AdminProfilePage() {
  const { admin, isLoading, updateAdmin, isUpdating } = useAdminProfile();
  const { theme, resolvedTheme, setTheme } = useTheme();
  const queryClient = useQueryClient();

  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [initialFirstName, setInitialFirstName] = useState("");
  const [initialLastName, setInitialLastName] = useState("");
  const [notificationsEnabled, setNotificationsEnabled] = useState(() => {
    const stored = localStorage.getItem("browserNotificationsEnabled");
    if (stored !== null) return stored === "true";
    return typeof Notification !== "undefined" && Notification.permission === "granted";
  });

  useEffect(() => {
    if (admin) {
      setFirstName(admin.firstName ?? "");
      setLastName(admin.lastName ?? "");
      setInitialFirstName(admin.firstName ?? "");
      setInitialLastName(admin.lastName ?? "");
    }
  }, [admin]);

  useEffect(() => {
    function syncPermission() {
      if (typeof Notification !== "undefined" && Notification.permission === "denied") {
        setNotificationsEnabled(false);
        localStorage.setItem("browserNotificationsEnabled", "false");
      }
    }
    document.addEventListener("visibilitychange", syncPermission);
    return () => document.removeEventListener("visibilitychange", syncPermission);
  }, []);

  async function enableNotifications() {
    if (typeof Notification === "undefined") {
      toast.error("This browser can't show notifications.");
      return;
    }
    if (Notification.permission === "denied") {
      toast.error(
        "Notifications are blocked by your browser. Click the lock icon in the address bar and allow notifications, then try again.",
        { duration: 6000 },
      );
      return;
    }
    const permission =
      Notification.permission === "granted" ? "granted" : await Notification.requestPermission();
    const granted = permission === "granted";
    setNotificationsEnabled(granted);
    localStorage.setItem("browserNotificationsEnabled", String(granted));
    if (!granted) toast.error("Notification permission was not granted.");
  }

  function disableNotifications() {
    localStorage.setItem("browserNotificationsEnabled", "false");
    setNotificationsEnabled(false);
  }

  const isDirty = firstName !== initialFirstName || lastName !== initialLastName;

  const handleSave = async () => {
    await updateAdmin({ firstName, lastName });
    setInitialFirstName(firstName);
    setInitialLastName(lastName);
  };

  if (isLoading) {
    return (
      <div className="mx-auto flex w-full max-w-5xl flex-col gap-6 pt-6">
        <div className="bg-muted h-28 animate-pulse rounded-xl" />
        <div className="bg-muted h-56 animate-pulse rounded-xl" />
      </div>
    );
  }

  if (!admin) return null;

  const fullName = [admin.firstName, admin.lastName].filter(Boolean).join(" ");
  const initials =
    fullName
      .trim()
      .split(/\s+/)
      .map((p) => p[0] ?? "")
      .join("")
      .toUpperCase()
      .slice(0, 2) || "?";
  const roleLabel = labelOf(TEAM_ROLE_LABELS, admin.role);
  const totpEnabled = admin.totpEnabled ?? false;

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-8 pt-6 pb-12">
      <Card className="py-0">
        <CardContent className="flex flex-col gap-5 p-6 sm:flex-row sm:items-center">
          <Avatar className="size-16 shrink-0">
            <AvatarFallback className="bg-primary text-primary-foreground text-xl font-semibold">
              {initials}
            </AvatarFallback>
          </Avatar>
          <div className="min-w-0 flex-1">
            <h1 className="truncate text-xl font-semibold">{fullName}</h1>
            <p className="text-muted-foreground mt-0.5 flex items-center gap-1.5 text-sm">
              <IconMail className="size-4 shrink-0" />
              <span className="truncate">{admin.email}</span>
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Badge variant="secondary" className="gap-1 rounded-full">
              <IconShieldCheck className="size-3.5" />
              {roleLabel}
            </Badge>
            <StatusBadge on={totpEnabled} onLabel="Two-step sign-in on" offLabel="Two-step sign-in off" />
          </div>
        </CardContent>
      </Card>

      <Section
        title="Your details"
        description="Your name as teammates see it in chats, logs and assignments. Email and role are set by a super admin."
      >
        <Card className="py-0">
          <CardContent className="flex flex-col gap-5 p-6">
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
              <Field label="First name">
                <Input value={firstName} onChange={(e) => setFirstName(e.target.value)} placeholder="First name" />
              </Field>
              <Field label="Last name">
                <Input value={lastName} onChange={(e) => setLastName(e.target.value)} placeholder="Last name" />
              </Field>
              <Field label="Email">
                <Input value={admin.email} disabled />
              </Field>
              <Field label="Role">
                <Input value={roleLabel} disabled />
              </Field>
            </div>
            <div className="flex items-center justify-end gap-3">
              {isDirty && <span className="text-muted-foreground text-xs">Unsaved changes</span>}
              <Button onClick={handleSave} disabled={!isDirty || isUpdating}>
                {isUpdating ? "Saving…" : "Save"}
              </Button>
            </div>
          </CardContent>
        </Card>
      </Section>

      <Section
        title="Security"
        description="How you sign in. Two-step sign-in protects your account if someone gets into your email."
      >
        <SecurityCard
          totpEnabled={totpEnabled}
          onChanged={() => {
            queryClient.invalidateQueries({ queryKey: ["admin", "me"] }).catch(() => undefined);
          }}
        />
      </Section>

      <Section title="Preferences" description="Saved in this browser only.">
        <Card className="gap-0 divide-y py-0">
          <SettingRow
            icon={resolvedTheme === "dark" ? <IconMoon className="size-5" /> : <IconSun className="size-5" />}
            title="Appearance"
            hint="System follows your computer's setting."
            action={
              <div role="radiogroup" aria-label="Appearance" className="bg-muted flex rounded-lg p-1">
                {THEME_CHOICES.map((choice) => (
                  <button
                    key={choice.value}
                    type="button"
                    role="radio"
                    aria-checked={theme === choice.value}
                    onClick={() => setTheme(choice.value)}
                    className={cn(
                      "flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors",
                      theme === choice.value
                        ? "bg-background text-foreground shadow-sm"
                        : "text-muted-foreground hover:text-foreground",
                    )}
                  >
                    {choice.icon}
                    <span className="hidden sm:inline">{choice.label}</span>
                  </button>
                ))}
              </div>
            }
          />
          <SettingRow
            icon={<IconBell className="size-5" />}
            title="Browser notifications"
            hint="Pop-up alerts on this computer for admin notifications, even when the admin is in another tab."
            action={
              <Switch
                checked={notificationsEnabled}
                onCheckedChange={(checked) => (checked ? enableNotifications() : disableNotifications())}
              />
            }
          />
        </Card>
      </Section>
    </div>
  );
}

function Field({ label, children }: Readonly<{ label: string; children: React.ReactNode }>) {
  return (
    <label className="flex flex-col gap-1.5">
      <span className="text-muted-foreground text-xs font-medium">{label}</span>
      {children}
    </label>
  );
}
