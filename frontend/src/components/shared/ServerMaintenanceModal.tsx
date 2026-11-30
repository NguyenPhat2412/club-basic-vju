"use client";

import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { RefreshCw, Sparkles, WifiOff, X } from "lucide-react";
import { API_BASE } from "@/lib/api/client";
import {
  getServerHealthIncidentSeq,
  getServerHealthState,
  reportServerRecovered,
  ServerHealthState,
  subscribeServerHealth,
} from "@/lib/api/server-health";
import { useI18n } from "@/providers/I18nContext";
import { Button } from "@/components/ui/button";

const AUTO_RETRY_SECONDS = 15;

const COPY = {
  vi: {
    maintenanceBadge: "VJU ClubHub · Đang nâng cấp",
    maintenanceTitle: "VJU ClubHub đang bảo trì chút xíu!",
    maintenanceDesc:
      "Hệ thống đang được chăm chút và nâng cấp để hoạt động mượt mà hơn. Hẹn bạn quay lại sau vài phút nhé!",
    offlineBadge: "Kết nối mạng tạm gián đoạn",
    offlineTitle: "Ôi, thiết bị của bạn đang mất mạng!",
    offlineDesc:
      "Vui lòng kiểm tra lại Wi-Fi hoặc dữ liệu di động, rồi bấm thử kết nối lại nhé.",
    retryBtn: "Thử kết nối lại ngay",
    retryingBtn: "Đang kiểm tra máy chủ…",
    autoRetry: (s: number) => `Tự động kết nối lại sau ${s} giây`,
    closeBtn: "Đóng tạm",
    cloudTag: "Đang bảo trì…",
  },
  en: {
    maintenanceBadge: "VJU ClubHub · Quick Upgrade",
    maintenanceTitle: "VJU ClubHub is taking a quick maintenance break!",
    maintenanceDesc:
      "We are updating the system so everything runs smoother for VJU clubs. See you back in a few minutes!",
    offlineBadge: "Connection Lost",
    offlineTitle: "Oops, your device appears to be offline!",
    offlineDesc:
      "Please check your Wi-Fi or mobile connection and tap retry.",
    retryBtn: "Try reconnecting now",
    retryingBtn: "Checking server…",
    autoRetry: (s: number) => `Auto-retrying in ${s}s`,
    closeBtn: "Dismiss",
    cloudTag: "Updating…",
  },
  ja: {
    maintenanceBadge: "VJU ClubHub · メンテナンス中",
    maintenanceTitle: "VJU ClubHubはただいまメンテナンス中です！",
    maintenanceDesc:
      "より快適にご利用いただけるようシステムを更新しています。数分後にもう一度アクセスしてくださいね。",
    offlineBadge: "オフライン",
    offlineTitle: "インターネット接続が切れているようです",
    offlineDesc:
      "Wi-Fiまたはモバイル通信を確認のうえ、再接続をお試しください。",
    retryBtn: "今すぐ再接続する",
    retryingBtn: "サーバーを確認中…",
    autoRetry: (s: number) => `${s}秒後に自動再接続します`,
    closeBtn: "閉じる",
    cloudTag: "更新中…",
  },
} as const;

function CuteCloudMascot({ offline, tag }: { offline: boolean; tag: string }) {
  return (
    <div className="relative mx-auto flex h-36 w-52 items-center justify-center select-none">
      {/* Subtle pulsing sakura aura */}
      <div className="absolute inset-x-6 top-4 bottom-2 rounded-full bg-rose-100/80 blur-xl" />

      {/* Cute Smiling Cloud SVG (strict 60/30/10 tokens, zero hardcoded hex) */}
      <svg
        viewBox="0 0 220 140"
        className="relative z-10 h-32 w-48 drop-shadow-sm"
        aria-hidden="true"
      >
        {/* Floating sakura petals & sparkles */}
        <circle cx="28" cy="36" r="4" className="fill-rose-200" />
        <circle cx="192" cy="32" r="5" className="fill-rose-200" />
        <circle cx="182" cy="108" r="3.5" className="fill-primary/25" />
        <path
          d="M36 96 L38 91 L40 96 L45 98 L40 100 L38 105 L36 100 L31 98 Z"
          className="fill-primary/35"
        />
        <path
          d="M180 54 L181.5 50 L183 54 L187 55.5 L183 57 L181.5 61 L180 57 L176 55.5 Z"
          className="fill-primary/40"
        />

        {/* Soft cloud shadow */}
        <ellipse cx="110" cy="124" rx="58" ry="7" className="fill-slate-200/80" />

        {/* Fluffy cloud body */}
        <path
          d="M62 110 H158 C176 110 189 97 189 80 C189 65 178 53 163 51 C159 30 141 16 119 16 C100 16 84 27 77 44 C73 42 68 41 63 41 C45 41 31 55 31 73 C31 93 45 110 62 110 Z"
          className="fill-white stroke-primary/25"
          strokeWidth="3"
          strokeLinejoin="round"
        />

        {/* Rosy cheeks */}
        <ellipse cx="78" cy="83" rx="9" ry="5" className="fill-rose-200/90" />
        <ellipse cx="142" cy="83" rx="9" ry="5" className="fill-rose-200/90" />

        {/* Cute eyes + smile */}
        {offline ? (
          <>
            <path d="M84 71 Q89 75 94 71" fill="none" className="stroke-slate-800" strokeWidth="3" strokeLinecap="round" />
            <path d="M126 71 Q131 75 136 71" fill="none" className="stroke-slate-800" strokeWidth="3" strokeLinecap="round" />
            <path d="M102 84 Q110 79 118 84" fill="none" className="stroke-primary" strokeWidth="3" strokeLinecap="round" />
          </>
        ) : (
          <>
            {/* Happy curved smiling eyes (^ ^) */}
            <path d="M83 73 Q89 65 95 73" fill="none" className="stroke-slate-800" strokeWidth="3.2" strokeLinecap="round" />
            <path d="M125 73 Q131 65 137 73" fill="none" className="stroke-slate-800" strokeWidth="3.2" strokeLinecap="round" />
            {/* Sweet cheerful smile */}
            <path d="M100 81 Q110 91 120 81" fill="none" className="stroke-primary" strokeWidth="3.2" strokeLinecap="round" />
          </>
        )}
      </svg>

      {/* VJU ClubHub Logo Emblem pinned neatly onto the cloud */}
      <div className="absolute top-1.5 right-6 z-20 flex size-11 items-center justify-center rounded-full border-2 border-primary/25 bg-white p-1 shadow-md">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/images/vju-logo.png"
          alt="VJU ClubHub"
          className="size-full rounded-full object-contain"
        />
      </div>

      {/* Cute floating tag pill */}
      <span className="absolute bottom-1 z-20 inline-flex items-center gap-1 rounded-full border border-primary/20 bg-rose-50 px-2.5 py-0.5 text-[10.5px] font-bold text-primary shadow-2xs">
        {offline ? <WifiOff size={10} /> : <Sparkles size={10} />}
        {tag}
      </span>
    </div>
  );
}

export function ServerMaintenanceModal() {
  const { locale } = useI18n();
  const queryClient = useQueryClient();
  const health: ServerHealthState = useSyncExternalStore(
    subscribeServerHealth,
    getServerHealthState,
    () => "online",
  );
  const incidentSeq = useSyncExternalStore(
    subscribeServerHealth,
    getServerHealthIncidentSeq,
    () => 0,
  );

  const [dismissedSeq, setDismissedSeq] = useState<number>(0);
  const [checking, setChecking] = useState(false);
  const [countdown, setCountdown] = useState(AUTO_RETRY_SECONDS);

  const open = health !== "online" && dismissedSeq !== incidentSeq;
  const copy = COPY[locale] ?? COPY.vi;
  const isOffline = health === "offline";

  const probeServer = useCallback(async () => {
    if (checking) return;
    setChecking(true);
    try {
      const res = await fetch(`${API_BASE}/api/v1/public/system-status`, {
        credentials: "include",
        cache: "no-store",
      });
      if (res.ok) {
        reportServerRecovered();
        await queryClient.invalidateQueries();
      }
    } catch {
      // Still unavailable — countdown will retry automatically
    } finally {
      setChecking(false);
      setCountdown(AUTO_RETRY_SECONDS);
    }
  }, [checking, queryClient]);

  useEffect(() => {
    if (!open) return;
    const timer = window.setInterval(() => {
      setCountdown((prev) => {
        if (prev <= 1) {
          void probeServer();
          return AUTO_RETRY_SECONDS;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [open, probeServer]);

  useEffect(() => {
    if (!open) return;
    const onOnline = () => void probeServer();
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setDismissedSeq(incidentSeq);
    };
    window.addEventListener("online", onOnline);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [incidentSeq, open, probeServer]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="server-maintenance-title"
      data-ui="server-maintenance-modal"
      data-no-i18n="true"
      className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-xs fade-in"
    >
      <div className="relative w-full max-w-md overflow-hidden rounded-3xl border border-border bg-card p-6 text-center shadow-2xl sm:p-7">
        <button
          type="button"
          aria-label={copy.closeBtn}
          onClick={() => setDismissedSeq(incidentSeq)}
          className="absolute top-4 right-4 grid size-8 place-items-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
        >
          <X size={16} />
        </button>

        <CuteCloudMascot offline={isOffline} tag={copy.cloudTag} />

        <div className="mt-3 inline-flex items-center gap-1.5 rounded-full border border-primary/20 bg-rose-50 px-3 py-1 text-[11px] font-bold text-primary">
          <span className="size-1.5 rounded-full bg-primary" />
          {isOffline ? copy.offlineBadge : copy.maintenanceBadge}
        </div>

        <h2
          id="server-maintenance-title"
          className="mt-3 font-serif text-xl font-bold text-foreground sm:text-2xl"
        >
          {isOffline ? copy.offlineTitle : copy.maintenanceTitle}
        </h2>

        <p className="mx-auto mt-2 max-w-[36ch] text-sm leading-relaxed text-muted-foreground">
          {isOffline ? copy.offlineDesc : copy.maintenanceDesc}
        </p>

        <div className="mt-6 flex flex-col gap-2.5 sm:flex-row sm:justify-center">
          <Button
            type="button"
            onClick={() => void probeServer()}
            disabled={checking}
            className="h-10 rounded-full px-5 text-sm font-semibold"
          >
            <RefreshCw size={15} className={checking ? "animate-spin" : ""} />
            {checking ? copy.retryingBtn : copy.retryBtn}
          </Button>
          <Button
            type="button"
            variant="outline"
            onClick={() => setDismissedSeq(incidentSeq)}
            className="h-10 rounded-full px-4 text-sm font-semibold"
          >
            {copy.closeBtn}
          </Button>
        </div>

        <p className="mt-4 text-xs font-medium text-muted-foreground tabular-nums">
          {copy.autoRetry(countdown)}
        </p>
      </div>
    </div>
  );
}
