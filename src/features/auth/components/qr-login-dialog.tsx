import { useEffect, useRef, useState } from "react";
import QrCodeStyling from "qr-code-styling";
import { useNavigate } from "@tanstack/react-router";
import { io, type Socket } from "socket.io-client";
import { IconCheck, IconRefresh, IconX } from "@tabler/icons-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "#/components/ui/dialog";
import { Button } from "#/components/ui/button";
import {
  initQrSession,
  consumeQrSession,
  pollQrSession,
} from "#/lib/api/auth-controller";
import { getRoundedLogoDataUrl } from "#/lib/qr-utils";

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Approved: the page takes over with its code-app step (kept across reloads). */
  onTotpRequired: (pendingToken: string) => void;
};

type Phase =
  | "loading"
  | "ready"
  | "approved"
  | "done"
  | "expired"
  | "refused"
  | "error";

/**
 * A backstop for the socket: if it never connects (a proxy, a flaky network),
 * the phone's answer still arrives within a few seconds.
 */
const POLL_MS = 4000;

const STEPS = [
  "Open your phone's camera and scan this code.",
  "On the page that opens, check it names this browser, then tap Approve. The first time, sign in there and link the phone.",
  "Come back here and enter the code from your code app.",
] as const;

/**
 * Sign in on this computer by approving from a phone that is already signed
 * in to the admin. The phone approves for its own account; this side then
 * asks for the two-step code before any session is set.
 */
export function QrLoginDialog({ open, onOpenChange, onTotpRequired }: Readonly<Props>) {
  const navigate = useNavigate();
  const [phase, setPhase] = useState<Phase>("loading");
  const [qrUrl, setQrUrl] = useState("");
  const [expiresIn, setExpiresIn] = useState(0);
  const [secondsLeft, setSecondsLeft] = useState(0);
  const socketRef = useRef<Socket | null>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const answeredRef = useRef(false);
  const qrContainerRef = useRef<HTMLDivElement | null>(null);

  function stopWaiting() {
    if (timerRef.current) clearInterval(timerRef.current);
    if (pollRef.current) clearInterval(pollRef.current);
    timerRef.current = null;
    pollRef.current = null;
    socketRef.current?.disconnect();
    socketRef.current = null;
  }

  function redirectToHome() {
    onOpenChange(false);
    void navigate({ to: "/" });
  }

  /** The phone answered, by socket or by poll: act on it once. */
  function onAnswer(answer: "confirmed" | "refused", sessionId: string, nonce: string) {
    if (answeredRef.current) return;
    answeredRef.current = true;
    stopWaiting();
    if (answer === "refused") {
      setPhase("refused");
      return;
    }
    setPhase("approved");
    consumeQrSession(sessionId, nonce)
      .then((result) => {
        if (result.totpRequired && result.pendingToken) {
          onTotpRequired(result.pendingToken);
        } else {
          setPhase("done");
          setTimeout(redirectToHome, 600);
        }
      })
      .catch(() => setPhase("error"));
  }

  async function startSession() {
    stopWaiting();
    answeredRef.current = false;
    setPhase("loading");

    try {
      const session = await initQrSession();
      setQrUrl(session.qrUrl);
      setExpiresIn(session.expiresIn);
      setSecondsLeft(session.expiresIn);
      setPhase("ready");

      timerRef.current = setInterval(() => {
        setSecondsLeft((s) => {
          if (s <= 1) {
            stopWaiting();
            setPhase((p) => (p === "ready" ? "expired" : p));
            return 0;
          }
          return s - 1;
        });
      }, 1000);

      const socket = io("/qr", { transports: ["websocket"], autoConnect: true });
      socket.on("connect", () => {
        socket.emit("join-qr", { sessionId: session.sessionId });
      });
      socket.on("qr:confirmed", () =>
        onAnswer("confirmed", session.sessionId, session.consumeNonce),
      );
      socket.on("qr:refused", () =>
        onAnswer("refused", session.sessionId, session.consumeNonce),
      );
      socketRef.current = socket;

      pollRef.current = setInterval(() => {
        pollQrSession(session.sessionId)
          .then(({ status }) => {
            if (status === "confirmed" || status === "refused") {
              onAnswer(status, session.sessionId, session.consumeNonce);
            }
          })
          .catch(() => undefined);
      }, POLL_MS);
    } catch {
      setPhase("error");
    }
  }

  useEffect(() => {
    if (open) {
      void startSession();
    } else {
      stopWaiting();
      setPhase("loading");
      setQrUrl("");
    }
    return stopWaiting;
    // startSession is recreated each render; only `open` should restart it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  useEffect(() => {
    if (!qrUrl || !qrContainerRef.current) return;
    const container = qrContainerRef.current;
    let cancelled = false;
    void getRoundedLogoDataUrl("/rabotka-logo.png", 64, 12).then((logoDataUrl) => {
      if (cancelled) return;
      const qr = new QrCodeStyling({
        width: 196,
        height: 196,
        margin: 0,
        data: qrUrl,
        image: logoDataUrl,
        dotsOptions: { type: "rounded", color: "#1c1c1c" },
        cornersSquareOptions: { type: "extra-rounded", color: "#37a148" },
        cornersDotOptions: { type: "rounded", color: "#1c1c1c" },
        backgroundOptions: { color: "#ffffff" },
        imageOptions: { margin: 2 },
        qrOptions: { errorCorrectionLevel: "H" },
      });
      container.innerHTML = "";
      qr.append(container);
    });
    return () => {
      cancelled = true;
    };
  }, [qrUrl, phase]);

  const minutes = Math.floor(secondsLeft / 60);
  const seconds = String(secondsLeft % 60).padStart(2, "0");
  const locked = phase === "approved" || phase === "done";
  const showQr = phase === "ready" || phase === "expired";

  const title = phase === "refused" ? "Sign-in refused" : "Sign in with your phone";
  const description =
    phase === "refused"
      ? "Your phone refused this sign-in. Nothing was signed in."
      : "Approve this sign-in from a phone linked to your Rabotka admin account.";

  return (
    <Dialog open={open} onOpenChange={locked ? undefined : onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>

        {phase === "loading" && (
          <div className="flex flex-col items-center gap-5 py-2">
            <div className="size-[228px] animate-pulse rounded-2xl bg-muted" />
            <div className="h-16 w-full animate-pulse rounded-lg bg-muted" />
          </div>
        )}

        {showQr && (
          <div className="flex flex-col items-center gap-5 py-1">
            <div className="relative">
              <div
                className={`rounded-2xl bg-white p-4 ring-1 ring-black/10 transition ${
                  phase === "expired" ? "opacity-20 grayscale" : ""
                }`}
              >
                <div ref={qrContainerRef} className="size-[196px]" />
              </div>
              {phase === "expired" && (
                <div className="absolute inset-0 flex flex-col items-center justify-center gap-3">
                  <p className="text-sm font-medium">Code expired</p>
                  <Button size="sm" onClick={() => void startSession()}>
                    <IconRefresh className="size-4" />
                    New code
                  </Button>
                </div>
              )}
            </div>

            {phase === "ready" && (
              <div className="flex w-full flex-col gap-1.5">
                <div className="bg-muted h-1 w-full overflow-hidden rounded-full">
                  <div
                    className="bg-primary h-full rounded-full transition-[width] duration-1000 ease-linear"
                    style={{ width: `${expiresIn ? (secondsLeft / expiresIn) * 100 : 0}%` }}
                  />
                </div>
                <p className="text-muted-foreground text-center text-xs">
                  Waiting for your phone · expires in{" "}
                  <span className="text-foreground font-mono tabular-nums">
                    {minutes}:{seconds}
                  </span>
                </p>
              </div>
            )}

            <ol className="flex w-full flex-col gap-2.5">
              {STEPS.map((step, index) => (
                <li key={step} className="flex gap-3 text-sm">
                  <span className="bg-muted text-foreground flex size-6 shrink-0 items-center justify-center rounded-full text-xs font-semibold">
                    {index + 1}
                  </span>
                  <span className="text-muted-foreground pt-0.5">{step}</span>
                </li>
              ))}
            </ol>
          </div>
        )}

        {(phase === "approved" || phase === "done") && (
          <div className="flex flex-col items-center gap-4 py-10">
            {phase === "done" ? (
              <span className="bg-primary/10 text-primary flex size-12 items-center justify-center rounded-full">
                <IconCheck className="size-6" />
              </span>
            ) : (
              <div className="border-muted border-t-foreground size-10 animate-spin rounded-full border-2" />
            )}
            <p className="text-sm font-medium">
              {phase === "done" ? "Signed in. Opening the admin…" : "Approved on your phone. One moment…"}
            </p>
          </div>
        )}

        {phase === "refused" && (
          <div className="flex flex-col items-center gap-4 py-6 text-center">
            <span className="bg-destructive/10 text-destructive flex size-12 items-center justify-center rounded-full">
              <IconX className="size-6" />
            </span>
            <p className="text-muted-foreground text-sm">
              If that wasn't meant, start again and approve on your phone.
            </p>
            <Button variant="outline" onClick={() => void startSession()}>
              <IconRefresh className="size-4" />
              New code
            </Button>
          </div>
        )}

        {phase === "error" && (
          <div className="flex flex-col items-center gap-3 py-6">
            <p className="text-destructive text-sm">Couldn't complete the QR sign-in.</p>
            <Button size="sm" variant="outline" onClick={() => void startSession()}>
              Try again
            </Button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
