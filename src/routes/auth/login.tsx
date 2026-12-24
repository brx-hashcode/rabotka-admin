import { useState } from "react";
import {
  createFileRoute,
  redirect,
  useNavigate,
  isRedirect,
  useSearch,
} from "@tanstack/react-router";
import { useMutation } from "@tanstack/react-query";

import rabotkaLogo from "#/assets/rabotka-logo.png";
import { ChatDoodleBg } from "#/pages/profile-detail/components/chat-doodle-bg";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "#/components/ui/card";
import { Button } from "#/components/ui/button";
import { Input } from "#/components/ui/input";
import { Step1EmailForm } from "#/features/auth/components/step1-email-form";
import { Step2OtpForm } from "#/features/auth/components/step2-otp-form";
import { QrLoginDialog } from "#/features/auth/components/qr-login-dialog";
import { useSendOtpMutation } from "#/hooks/use-send-otp-mutation";
import { useVerifyOtpMutation } from "#/hooks/use-verify-otp-mutation";
import { getMe, totpLogin } from "#/lib/api/auth-controller";
import { getQueryClient } from "#/app/providers";
import { toast } from "sonner";
import { friendlyError } from "#/lib/api/friendly-error";
import { getSafeRedirectTarget } from "#/lib/safe-redirect";
import { clearPendingTotp, loadPendingTotp, savePendingTotp } from "#/features/auth/pending-totp";

/**
 * Each step lives in the address, so a reload (a phone browser often reloads
 * the tab after you switch to your mail or code app) keeps you where you were.
 */
type LoginSearch = {
  redirect?: string;
  step?: "code" | "totp";
  email?: string;
  method?: "qr";
};

export const Route = createFileRoute("/auth/login")({
  validateSearch: (search: Record<string, unknown>): LoginSearch => ({
    redirect: typeof search.redirect === "string" && search.redirect ? search.redirect : undefined,
    step: search.step === "code" || search.step === "totp" ? search.step : undefined,
    email: typeof search.email === "string" && search.email.includes("@") ? search.email : undefined,
    method: search.method === "qr" ? "qr" : undefined,
  }),
  beforeLoad: async ({ location }) => {
    try {
      await getQueryClient().ensureQueryData({
        queryKey: ["admin", "me"],
        queryFn: getMe,
      });

      const redirectParam = new URL(
        location.href,
        globalThis.location.origin,
      ).searchParams.get("redirect");
      const safeTarget = getSafeRedirectTarget(redirectParam ?? "");

      if (safeTarget) {
        globalThis.location.replace(safeTarget);
        return;
      }

      throw redirect({ to: "/" });
    } catch (error) {
      if (isRedirect(error)) throw error;
    }
  },
  component: LoginPage,
});

function LoginPage() {
  const navigate = useNavigate();
  const search = useSearch({ from: "/auth/login" });
  const redirectTarget = search.redirect ?? "";
  const email = search.email ?? "";
  const [pendingToken, setPendingToken] = useState(() => loadPendingTotp() ?? "");
  const [totpCode, setTotpCode] = useState("");

  const step: 1 | 2 | 3 =
    search.step === "totp" && pendingToken ? 3 : search.step === "code" && email ? 2 : 1;
  const qrOpen = step === 1 && search.method === "qr";

  function goTo(next: Omit<LoginSearch, "redirect">, replace = false) {
    void navigate({
      to: "/auth/login",
      search: { ...(redirectTarget ? { redirect: redirectTarget } : {}), ...next },
      replace,
    });
  }

  function finish() {
    clearPendingTotp();
    const safeTarget = getSafeRedirectTarget(redirectTarget);
    if (safeTarget) {
      globalThis.location.assign(safeTarget);
    } else {
      void navigate({ to: "/" });
    }
  }

  /** Email or QR passed: the code-app step, kept across reloads. */
  function toTotpStep(token: string) {
    savePendingTotp(token);
    setPendingToken(token);
    setTotpCode("");
    goTo({ step: "totp" }, true);
  }

  const sendOtp = useSendOtpMutation();
  const verifyOtp = useVerifyOtpMutation();

  const verifyTotp = useMutation({
    mutationFn: () => totpLogin(pendingToken, totpCode),
    onSuccess: () => {
      toast.success("You're signed in");
      finish();
    },
    onError: (error: Error) => {
      toast.error("That code didn't work", {
        description: friendlyError(error, "Check the code and try again."),
      });
    },
  });

  async function handleSendOtp(data: { email: string }) {
    await sendOtp.mutateAsync(data.email);
    goTo({ step: "code", email: data.email });
  }

  async function handleVerifyOtp(data: { otp: string }) {
    const result = await verifyOtp.mutateAsync({ email, otp: data.otp });

    if (result.totpRequired && result.pendingToken) {
      toTotpStep(result.pendingToken);
      return;
    }
    finish();
  }

  async function handleResend() {
    await sendOtp.mutateAsync(email);
  }

  const stepTitle = step === 1 ? "Admin sign in" : step === 2 ? "Check your email" : "Two-step sign-in";
  const stepDesc =
    step === 1
      ? "Enter your email and we'll send you a sign-in code"
      : step === 2
        ? "Enter the 6-digit code sent to your email"
        : "Enter the 6-digit code from your code app";

  return (
    <div className="relative min-h-screen flex items-center justify-center bg-background px-4">
      <ChatDoodleBg />
      <div className="relative z-10 w-full max-w-sm">
        <Card>
          <CardHeader className="text-center space-y-1">
            <div className="flex justify-center mb-2">
              <img src={rabotkaLogo} alt="Rabotka" className="h-14 w-auto" />
            </div>
            <CardTitle className="text-xl">{stepTitle}</CardTitle>
            <CardDescription>{stepDesc}</CardDescription>
          </CardHeader>

          <CardContent>
            {step === 1 && (
              <Step1EmailForm
                onSubmit={handleSendOtp}
                isLoading={sendOtp.isPending}
                serverError={
                  sendOtp.isError
                    ? friendlyError(sendOtp.error, "Couldn't send the code. Try again.")
                    : null
                }
              />
            )}

            {step === 2 && (
              <Step2OtpForm
                email={email}
                onSubmit={handleVerifyOtp}
                onResend={handleResend}
                onBack={() => goTo({}, true)}
                isVerifying={verifyOtp.isPending}
                isResending={sendOtp.isPending}
                serverError={
                  verifyOtp.isError
                    ? friendlyError(verifyOtp.error, "That code isn't right. Check it and try again.")
                    : null
                }
              />
            )}

            {step === 3 && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  verifyTotp.mutate();
                }}
                className="flex flex-col gap-4"
              >
                <Input
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  placeholder="000000"
                  maxLength={6}
                  value={totpCode}
                  onChange={(e) => setTotpCode(e.target.value.replace(/\D/g, ""))}
                  className="text-center text-xl tracking-widest font-mono"
                  autoFocus
                />
                {verifyTotp.isError && (
                  <p className="text-sm text-destructive text-center">
                    {friendlyError(
                      verifyTotp.error,
                      "That code isn't right. Check your code app and try again.",
                    )}
                  </p>
                )}
                <Button
                  type="submit"
                  className="w-full"
                  disabled={totpCode.length !== 6 || verifyTotp.isPending}
                >
                  {verifyTotp.isPending ? "Verifying…" : "Verify"}
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  className="w-full"
                  onClick={() => {
                    clearPendingTotp();
                    setPendingToken("");
                    setTotpCode("");
                    goTo({}, true);
                  }}
                >
                  Back to sign in
                </Button>
              </form>
            )}

            {step === 1 && (
              <>
                <div className="relative my-4">
                  <div className="absolute inset-0 flex items-center">
                    <span className="w-full border-t border-border" />
                  </div>
                  <div className="relative flex justify-center text-xs">
                    <span className="bg-card px-2 text-muted-foreground">
                      or
                    </span>
                  </div>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  className="w-full"
                  onClick={() => goTo({ method: "qr" })}
                >
                  Sign in with QR code
                </Button>
              </>
            )}
          </CardContent>
        </Card>
      </div>

      <QrLoginDialog
        open={qrOpen}
        onOpenChange={(open) => goTo(open ? { method: "qr" } : {}, true)}
        onTotpRequired={toTotpStep}
      />
    </div>
  );
}
