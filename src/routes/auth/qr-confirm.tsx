import { useCallback, useEffect, useState } from "react";
import { createFileRoute, useSearch } from "@tanstack/react-router";
import {
  IconCheck,
  IconClock,
  IconDeviceDesktop,
  IconDeviceMobile,
  IconMapPin,
  IconShieldLock,
  IconWorldWww,
  IconX,
} from "@tabler/icons-react";
import { Card, CardContent } from "#/components/ui/card";
import { Button } from "#/components/ui/button";
import rabotkaLogo from "#/assets/rabotka-logo.png";
import { ChatDoodleBg } from "#/pages/profile-detail/components/chat-doodle-bg";
import {
  confirmQrSessionFromPhone,
  describeQrSession,
  getMe,
  linkThisPhone,
  refuseQrSession,
  type QrSignInRequest,
} from "#/lib/api/auth-controller";
import { friendlyError } from "#/lib/api/friendly-error";
import { httpStatusOf } from "#/lib/auth/session";
import { countryName } from "#/lib/country-name";

export const Route = createFileRoute("/auth/qr-confirm")({
  validateSearch: (search: Record<string, unknown>) => ({
    session: typeof search.session === "string" ? search.session : "",
  }),
  component: QrConfirmPage,
});

type Phase =
  | { kind: "loading" }
  | { kind: "signed-out" }
  | { kind: "link"; linking?: boolean; error?: string }
  | { kind: "request"; request: QrSignInRequest }
  | { kind: "approving"; request: QrSignInRequest }
  | { kind: "refusing"; request: QrSignInRequest }
  | { kind: "approved" }
  | { kind: "refused" }
  | { kind: "gone" }
  | { kind: "needs-totp" }
  | { kind: "error"; message: string; request?: QrSignInRequest };

/** The backend's answer for a phone with no link (or one removed meanwhile). */
function isPhoneNotLinked(error: unknown): boolean {
  if (httpStatusOf(error) !== 403) return false;
  const body = (error as { body?: { code?: unknown } }).body;
  return body?.code === "phone_not_linked";
}

/**
 * The phone's half of a QR sign-in. The admin scanned the computer's code
 * with the camera; this page, on a phone they linked, shows which browser and
 * place is asking, and approves or refuses for their own account. The
 * computer then asks for the two-step code.
 *
 * A phone that isn't linked yet is linked here in one tap, after signing in
 * on it; the link lasts 90 days, so later scans go straight to the request.
 */
function QrConfirmPage() {
  const { session } = useSearch({ from: "/auth/qr-confirm" });
  const [phase, setPhase] = useState<Phase>({ kind: "loading" });

  /** Not linked: link it if this phone is signed in, else sign in first. */
  const notLinked = useCallback(async () => {
    try {
      await getMe();
      setPhase({ kind: "link" });
    } catch {
      setPhase({ kind: "signed-out" });
    }
  }, []);

  const load = useCallback(async () => {
    if (!session) {
      setPhase({ kind: "gone" });
      return;
    }
    try {
      const request = await describeQrSession(session);
      setPhase(request.status === "pending" ? { kind: "request", request } : { kind: "gone" });
    } catch (error) {
      if (isPhoneNotLinked(error)) await notLinked();
      else setPhase(phaseForError(error));
    }
  }, [session, notLinked]);

  useEffect(() => {
    void load();
  }, [load]);

  async function link() {
    setPhase({ kind: "link", linking: true });
    try {
      await linkThisPhone();
      setPhase({ kind: "loading" });
      await load();
    } catch (error) {
      if (httpStatusOf(error) === 401) {
        setPhase({ kind: "signed-out" });
      } else if (httpStatusOf(error) === 403) {
        setPhase({ kind: "needs-totp" });
      } else {
        setPhase({
          kind: "link",
          error: friendlyError(error, "Couldn't link this phone. Try again."),
        });
      }
    }
  }

  async function decide(approve: boolean, request: QrSignInRequest) {
    setPhase({ kind: approve ? "approving" : "refusing", request });
    try {
      if (approve) await confirmQrSessionFromPhone(session);
      else await refuseQrSession(session);
      setPhase({ kind: approve ? "approved" : "refused" });
    } catch (error) {
      if (isPhoneNotLinked(error)) {
        await notLinked();
        return;
      }
      const next = phaseForError(error);
      setPhase(next.kind === "error" ? { ...next, request } : next);
    }
  }

  return (
    <div className="relative min-h-screen flex items-center justify-center bg-background px-4 py-10">
      <ChatDoodleBg />
      <div className="relative z-10 w-full max-w-sm">
        <Card>
          <CardContent className="flex flex-col gap-5 pt-6">
            <img src={rabotkaLogo} alt="Rabotka" className="mx-auto h-11 w-auto" />
            <Body phase={phase} session={session} onDecide={decide} onLink={link} />
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function phaseForError(error: unknown): Phase {
  switch (httpStatusOf(error)) {
    case 401:
      // The QR expired or was already used (the phone's link is a 403).
      return { kind: "gone" };
    case 403:
      return { kind: "needs-totp" };
    case 404:
      return { kind: "gone" };
    case 429:
      return { kind: "gone" };
    default:
      return {
        kind: "error",
        message: friendlyError(error, "Couldn't reach Rabotka. Check your connection and try again."),
      };
  }
}

function Body({
  phase,
  session,
  onDecide,
  onLink,
}: Readonly<{
  phase: Phase;
  session: string;
  onDecide: (approve: boolean, request: QrSignInRequest) => void;
  onLink: () => void;
}>) {
  switch (phase.kind) {
    case "loading":
      return (
        <div className="flex flex-col gap-3 py-2">
          <div className="mx-auto h-5 w-48 animate-pulse rounded bg-muted" />
          <div className="h-36 animate-pulse rounded-xl bg-muted" />
          <div className="h-10 animate-pulse rounded-md bg-muted" />
        </div>
      );

    case "signed-out": {
      const back = `/auth/qr-confirm?session=${encodeURIComponent(session)}`;
      return (
        <Outcome
          icon={<IconShieldLock className="size-6" />}
          tone="neutral"
          title="Sign in on this phone first"
          text="To approve sign-ins, this phone has to be linked to your admin account. Sign in here once, then link it: you'll come straight back to this request."
        >
          <Button
            className="w-full"
            render={<a href={`/auth/login?redirect=${encodeURIComponent(back)}`} />}
          >
            Sign in
          </Button>
        </Outcome>
      );
    }

    case "link":
      return (
        <Outcome
          icon={<IconDeviceMobile className="size-6" />}
          tone="neutral"
          title="Link this phone?"
          text="A linked phone can approve your sign-ins on a computer for 90 days, even after you sign out here. You can remove it any time in My Profile."
        >
          {phase.error && <p className="text-destructive text-sm">{phase.error}</p>}
          <Button className="w-full" disabled={phase.linking} onClick={onLink}>
            {phase.linking ? "Linking…" : "Link this phone and continue"}
          </Button>
        </Outcome>
      );

    case "request":
    case "approving":
    case "refusing":
      return <Request phase={phase} onDecide={onDecide} />;

    case "approved":
      return (
        <Outcome
          icon={<IconCheck className="size-6" />}
          tone="good"
          title="Approved"
          text="Finish on the computer: it now asks for the 6-digit code from your code app. You can close this page."
        />
      );

    case "refused":
      return (
        <Outcome
          icon={<IconX className="size-6" />}
          tone="bad"
          title="Sign-in refused"
          text="The computer has been told, and this QR code no longer works. If you didn't open it yourself, nobody got in: no action is needed."
        />
      );

    case "gone":
      return (
        <Outcome
          icon={<IconClock className="size-6" />}
          tone="neutral"
          title="This QR code no longer works"
          text="It expired, was already used, or was refused. On the computer, open « Sign in with QR code » again to get a new one."
        />
      );

    case "needs-totp":
      return (
        <Outcome
          icon={<IconShieldLock className="size-6" />}
          tone="neutral"
          title="Turn on two-step sign-in first"
          text="QR sign-in finishes with the code from your code app. Set it up in your admin profile, then scan again."
        >
          <Button variant="outline" className="w-full" render={<a href="/profile" />}>
            Open my profile
          </Button>
        </Outcome>
      );

    case "error":
      return (
        <div className="flex flex-col gap-4">
          {phase.request && <Requester request={phase.request} />}
          <p className="text-destructive text-center text-sm">{phase.message}</p>
          <Button variant="outline" className="w-full" onClick={() => globalThis.location.reload()}>
            Try again
          </Button>
        </div>
      );
  }
}

function Request({
  phase,
  onDecide,
}: Readonly<{
  phase: Extract<Phase, { kind: "request" | "approving" | "refusing" }>;
  onDecide: (approve: boolean, request: QrSignInRequest) => void;
}>) {
  const { request } = phase;
  const busy = phase.kind !== "request";
  const secondsLeft = useCountdown(request.expiresIn);

  return (
    <div className="flex flex-col gap-5">
      <div className="text-center">
        <h1 className="text-xl font-semibold">Sign in on your computer?</h1>
        <p className="text-muted-foreground mt-1 text-sm">
          Approve only if you opened « Sign in with QR code » yourself, just now.
        </p>
      </div>

      <Requester request={request} />

      <div className="flex flex-col gap-2">
        <Button
          className="w-full"
          disabled={busy || secondsLeft === 0}
          onClick={() => onDecide(true, request)}
        >
          {phase.kind === "approving" ? "Approving…" : "Approve"}
        </Button>
        <Button
          variant="outline"
          className="text-destructive hover:text-destructive w-full"
          disabled={busy || secondsLeft === 0}
          onClick={() => onDecide(false, request)}
        >
          {phase.kind === "refusing" ? "Refusing…" : "Refuse"}
        </Button>
      </div>

      <p className="text-muted-foreground text-center text-xs">
        {secondsLeft === 0
          ? "This request has expired. Start again on the computer."
          : `Expires in ${formatSeconds(secondsLeft)}. The computer will then ask for your two-step code.`}
      </p>
    </div>
  );
}

/** The browser, place and address that opened the QR, as Rabotka saw them. */
function Requester({ request }: Readonly<{ request: QrSignInRequest }>) {
  const { browser, os, ip, country, city } = request.requester;
  const device =
    browser && os ? `${browser} on ${os}` : (browser ?? os ?? "Unknown browser");
  const place = [city, countryName(country)].filter(Boolean).join(", ");

  return (
    <div className="bg-muted/50 rounded-xl border p-4">
      <div className="flex items-center gap-3">
        <span className="bg-background flex size-10 shrink-0 items-center justify-center rounded-full border">
          <IconDeviceDesktop className="size-5" />
        </span>
        <div className="min-w-0">
          <p className="truncate font-medium">{device}</p>
          <p className="text-muted-foreground text-xs">
            Requested {timeAgo(request.requestedAt)}
          </p>
        </div>
      </div>
      <dl className="mt-4 grid gap-2 text-sm">
        <Fact icon={<IconMapPin className="size-4" />} label="Place">
          {place || "Unknown"}
        </Fact>
        <Fact icon={<IconWorldWww className="size-4" />} label="IP address">
          <span className="font-mono text-xs">{ip ?? "Unknown"}</span>
        </Fact>
      </dl>
    </div>
  );
}

function Fact({
  icon,
  label,
  children,
}: Readonly<{ icon: React.ReactNode; label: string; children: React.ReactNode }>) {
  return (
    <div className="flex items-center justify-between gap-3">
      <dt className="text-muted-foreground flex items-center gap-2">
        {icon}
        {label}
      </dt>
      <dd className="truncate text-right font-medium">{children}</dd>
    </div>
  );
}

function Outcome({
  icon,
  tone,
  title,
  text,
  children,
}: Readonly<{
  icon: React.ReactNode;
  tone: "good" | "bad" | "neutral";
  title: string;
  text: string;
  children?: React.ReactNode;
}>) {
  const toneClass = {
    good: "bg-primary/10 text-primary",
    bad: "bg-destructive/10 text-destructive",
    neutral: "bg-muted text-muted-foreground",
  }[tone];
  return (
    <div className="flex flex-col items-center gap-4 py-2 text-center">
      <span className={`flex size-12 items-center justify-center rounded-full ${toneClass}`}>
        {icon}
      </span>
      <div>
        <h1 className="text-xl font-semibold">{title}</h1>
        <p className="text-muted-foreground mt-1.5 text-sm">{text}</p>
      </div>
      {children}
    </div>
  );
}

function useCountdown(initial: number): number {
  const [left, setLeft] = useState(initial);
  useEffect(() => {
    setLeft(initial);
    const timer = setInterval(() => setLeft((s) => Math.max(0, s - 1)), 1000);
    return () => clearInterval(timer);
  }, [initial]);
  return left;
}

function formatSeconds(total: number): string {
  const m = Math.floor(total / 60);
  const s = String(total % 60).padStart(2, "0");
  return `${m}:${s}`;
}

function timeAgo(iso: string): string {
  const seconds = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 1000));
  if (seconds < 45) return "just now";
  const minutes = Math.round(seconds / 60);
  return minutes === 1 ? "1 minute ago" : `${minutes} minutes ago`;
}
