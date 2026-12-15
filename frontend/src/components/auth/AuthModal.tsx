"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { qk } from "@/lib/api/query-keys";
import { ArrowRight, LockKeyhole } from "lucide-react";
import { ApiError, apiModel, type AuthUserEnvelope } from "@/lib/api";
import { describeError } from "@/components/shared/ListPage";
import { GoogleSignInButton, OrDivider, useGoogleSignIn } from "@/components/shared/GoogleSignInButton";
import { FormField, Input, PasswordInput } from "@/components/ui/input";
import { VjuButtonOrnament } from "@/components/shared/VjuButtonOrnament";
import {
  AuthModalMode,
  LoginFieldErrors,
  validateLoginFields,
} from "@/forms/auth/auth-form";
import { toast } from "@/components/ui/toast";
import { cn } from "@/lib/utils";
import { AuthModalBanner } from "./AuthModalBanner";
import { AuthModalForgotForm } from "./AuthModalForgotForm";
import { AuthModalRegisterForm } from "./AuthModalRegisterForm";
import { Otp2FaChallengeModal } from "./Otp2FaChallengeModal";

export type { AuthModalMode };

const authInputCls = (hasError?: boolean, pad = "px-3") =>
  cn(
    "h-10 rounded-lg border-slate-300 bg-white text-sm text-slate-900",
    pad,
    hasError && "border-destructive focus:border-destructive focus:ring-destructive",
  );

export function AuthModal({
  open,
  initialMode = "login",
  defaultEmail,
  onClose,
  onSuccessRedirect = "/dashboard",
}: {
  open: boolean;
  initialMode?: AuthModalMode;
  defaultEmail?: string;
  onClose: () => void;
  onSuccessRedirect?: string | null;
}) {
  // Warm Google GSI config + script while browsing /home so modal opens with zero delay.
  useGoogleSignIn();

  if (!open) return null;

  return (
    <AuthModalDialog
      initialMode={initialMode}
      defaultEmail={defaultEmail}
      onClose={onClose}
      onSuccessRedirect={onSuccessRedirect}
    />
  );
}

function AuthModalDialog({
  initialMode,
  defaultEmail,
  onClose,
  onSuccessRedirect,
}: {
  initialMode: AuthModalMode;
  defaultEmail?: string;
  onClose: () => void;
  onSuccessRedirect: string | null;
}) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const google = useGoogleSignIn();
  const googleOn = !!google.data?.enabled;
  const allowedDomain = google.data?.allowedDomains[0] ?? "st.vju.ac.vn";

  const [mode, setMode] = useState<AuthModalMode>(initialMode ?? "login");
  const [email, setEmail] = useState(defaultEmail ?? "");
  const [password, setPassword] = useState("");
  const [loginErrors, setLoginErrors] = useState<LoginFieldErrors>({});
  const [loading, setLoading] = useState(false);
  const [twoFactorChallenge, setTwoFactorChallenge] = useState<{
    email?: string;
    password?: string;
    googleCredential?: string;
  } | null>(null);

  const handleClose = useCallback(() => {
    setTwoFactorChallenge(null);
    onClose();
  }, [onClose]);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !twoFactorChallenge) {
        handleClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [handleClose, twoFactorChallenge]);

  const switchMode = (nextMode: AuthModalMode) => {
    setTwoFactorChallenge(null);
    setLoginErrors({});
    setMode(nextMode);
  };

  const clearLoginError = (field: keyof LoginFieldErrors) =>
    setLoginErrors((prev) => (prev[field] ? { ...prev, [field]: undefined } : prev));

  const handleAuthSuccess = async (envelope?: AuthUserEnvelope) => {
    await queryClient.cancelQueries();
    queryClient.removeQueries({ queryKey: qk.me("permissions") });
    queryClient.removeQueries({ queryKey: qk.optionalMe("permissions") });
    queryClient.removeQueries({ queryKey: qk.dashboard() });
    if (envelope?.user) {
      queryClient.setQueryData(qk.optionalMe(), envelope.user);
      queryClient.setQueryData(qk.me(), envelope.user);
    }
    try {
      window.sessionStorage.setItem("vju_clubhub_auto_auth_prompted_v1", "1");
    } catch {
      // Ignore storage restrictions
    }
    await queryClient.invalidateQueries();
    handleClose();
    if (onSuccessRedirect) {
      router.push(onSuccessRedirect);
    } else {
      router.refresh();
    }
  };

  const submitLogin = async (event: FormEvent) => {
    event.preventDefault();
    const fieldErrors = validateLoginFields({ email, password });
    if (Object.keys(fieldErrors).length > 0) {
      setLoginErrors(fieldErrors);
      return;
    }
    setLoading(true);
    try {
      const envelope = await apiModel.login(email.trim(), password);
      await handleAuthSuccess(envelope);
    } catch (err) {
      if (err instanceof ApiError && err.code === "TWO_FACTOR_REQUIRED") {
        setTwoFactorChallenge({ email: email.trim(), password });
        return;
      }
      toast.error(describeError(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
    <div
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-950/60 p-3 sm:p-5 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
      onClick={handleClose}
    >
      <div
        className={cn(
          "relative my-auto max-h-[92dvh] w-full overflow-hidden rounded-2xl border border-slate-200 bg-white text-slate-900 shadow-2xl",
          mode === "register" ? "max-w-[480px]" : "max-w-[432px]",
        )}
        onClick={(event) => event.stopPropagation()}
      >
        <AuthModalBanner mode={mode} onClose={handleClose} />

        <div className="max-h-[calc(92dvh-132px)] overflow-y-auto px-5 pb-6 pt-5 sm:px-7">
          {mode !== "forgot" && (
            <div className="grid grid-cols-2 rounded-xl bg-slate-100 p-1">
              <button
                type="button"
                onClick={() => switchMode("login")}
                className={cn(
                  "rounded-lg py-2 text-xs font-bold transition-all sm:text-sm",
                  mode === "login" ? "bg-white text-primary shadow-2xs" : "text-slate-600 hover:text-slate-900",
                )}
              >
                Đăng nhập
              </button>
              <button
                type="button"
                onClick={() => switchMode("register")}
                className={cn(
                  "rounded-lg py-2 text-xs font-bold transition-all sm:text-sm",
                  mode === "register" ? "bg-white text-primary shadow-2xs" : "text-slate-600 hover:text-slate-900",
                )}
              >
                Đăng ký
              </button>
            </div>
          )}

          {mode !== "forgot" && (
            <div className="mt-4 grid gap-2.5">
              {googleOn ? (
                <div className="flex flex-col items-center gap-2">
                  <GoogleSignInButton
                    onSignedIn={handleAuthSuccess}
                    onTwoFactorRequired={(credential) => setTwoFactorChallenge({ googleCredential: credential })}
                    width={400}
                  />
                  <p className="text-center text-[11px] text-slate-500">
                    Sinh viên VJU khuyến nghị đăng nhập nhanh bằng email{" "}
                    <span className="font-semibold text-slate-700">@{allowedDomain}</span>
                  </p>
                </div>
              ) : (
                <div className="flex flex-col items-center gap-1.5">
                  <button
                    type="button"
                    disabled
                    className="flex h-10 w-full cursor-not-allowed items-center justify-center gap-2.5 rounded-lg border border-slate-200 bg-slate-50 px-4 text-xs font-semibold text-slate-500"
                  >
                    <svg viewBox="0 0 24 24" aria-hidden="true" className="size-4 shrink-0 fill-current">
                      <path d="M21.8 12.2c0-.7-.1-1.4-.2-2H12v3.8h5.5c-.2 1.2-1 2.3-2.1 3v2.5h3.4c2-1.8 3-4.5 3-7.3zM12 22c2.8 0 5.1-.9 6.8-2.5l-3.4-2.5c-.9.6-2.1 1-3.4 1-2.6 0-4.9-1.8-5.7-4.2H2.8v2.6C4.5 19.8 8 22 12 22zM6.3 13.8c-.2-.6-.3-1.2-.3-1.8s.1-1.2.3-1.8V7.6H2.8C2.1 9 1.7 10.4 1.7 12s.4 3 1.1 4.4l3.5-2.6zM12 6c1.5 0 2.9.5 4 1.5l3-3C17.1 2.8 14.8 2 12 2 8 2 4.5 4.2 2.8 7.6l3.5 2.6C7.1 7.8 9.4 6 12 6z" />
                    </svg>
                    <span>Đăng nhập bằng Google (@{allowedDomain})</span>
                  </button>
                  <p className="text-center text-[11px] text-slate-400">
                    Bật Google Client ID trong Cài đặt hệ thống để kích hoạt
                  </p>
                </div>
              )}
              <OrDivider label="hoặc dùng email & mật khẩu" />
            </div>
          )}

          {mode === "forgot" ? (
            <AuthModalForgotForm
              initialEmail={email}
              onEmailSync={setEmail}
              onBackToLogin={() => switchMode("login")}
            />
          ) : mode === "login" ? (
            <form noValidate onSubmit={submitLogin} className="mt-4 grid gap-4">
              <div className="grid gap-3.5">
                <FormField label="Địa chỉ email" required error={loginErrors.email}>
                  <Input
                    type="email" maxLength={320} autoComplete="username" aria-invalid={Boolean(loginErrors.email)}
                    value={email} onChange={(e) => { setEmail(e.target.value); clearLoginError("email"); }}
                    placeholder="sinhvien@st.vju.ac.vn" className={authInputCls(Boolean(loginErrors.email), "px-3.5")}
                  />
                </FormField>

                <div className="relative">
                  <FormField label="Mật khẩu" required error={loginErrors.password}>
                    <PasswordInput
                      maxLength={128} autoComplete="current-password" aria-invalid={Boolean(loginErrors.password)}
                      value={password} onChange={(e) => { setPassword(e.target.value); clearLoginError("password"); }}
                      placeholder="••••••••" className={authInputCls(Boolean(loginErrors.password), "px-3.5")}
                    />
                  </FormField>
                  <button
                    type="button" onClick={() => switchMode("forgot")}
                    className="absolute top-0 right-0 text-xs font-semibold text-primary hover:underline"
                  >
                    Quên mật khẩu?
                  </button>
                </div>
              </div>

              <div className="grid gap-3 pt-1">
                <button type="submit" disabled={loading} className="group relative flex h-11 w-full items-center justify-center gap-2 overflow-hidden rounded-lg border border-primary-on-dark/30 bg-primary text-sm font-bold text-white shadow-xs ring-1 ring-inset ring-white/15 transition-colors hover:bg-primary-hover disabled:opacity-60">
                  <VjuButtonOrnament variant="pill" tone="onPrimary" />
                  <span className="relative z-10 inline-flex items-center justify-center gap-2">
                    <LockKeyhole size={15} />
                    {loading ? "Đang đăng nhập…" : "Đăng nhập"}
                    <ArrowRight size={15} />
                  </span>
                </button>
                <p className="border-t border-slate-100 pt-3 text-center text-xs text-slate-600">
                  Bạn chưa có tài khoản?{" "}
                  <button type="button" onClick={() => switchMode("register")} className="font-bold text-primary hover:underline">
                    Đăng ký ngay →
                  </button>
                </p>
              </div>
            </form>
          ) : (
            <AuthModalRegisterForm
              email={email}
              password={password}
              loading={loading}
              inputCls={authInputCls}
              onEmailChange={setEmail}
              onPasswordChange={setPassword}
              onLoadingChange={setLoading}
              onSwitchToLogin={() => switchMode("login")}
              onSuccess={handleAuthSuccess}
            />
          )}
        </div>
      </div>
    </div>
    <Otp2FaChallengeModal
      open={Boolean(twoFactorChallenge)}
      onClose={() => setTwoFactorChallenge(null)}
      purpose="LOGIN_2FA"
      email={twoFactorChallenge?.email}
      password={twoFactorChallenge?.password}
      credential={twoFactorChallenge?.googleCredential}
      autoSendOnOpen
      onSubmitOtp={
        twoFactorChallenge?.googleCredential
          ? async (otpCode) => {
              const envelope = await apiModel.googleLogin(twoFactorChallenge.googleCredential!, true, otpCode);
              setTwoFactorChallenge(null);
              await handleAuthSuccess(envelope);
            }
          : undefined
      }
      onVerified={(result) => {
        setTwoFactorChallenge(null);
        void handleAuthSuccess(result && "user" in result ? result : undefined);
      }}
    />
    </>
  );
}
