"use client";

import { useEffect, useState } from "react";
import { UserPlus, X } from "lucide-react";
import { VjuButtonOrnament } from "@/components/shared/VjuButtonOrnament";
import { HOME_MESSAGES } from "@/i18n/home-messages";
import { useI18n } from "@/providers/I18nContext";
import { AuthModalMode } from "./AuthModal";

const DISMISSED_KEY = "vju_clubhub_prompt_dismissed_v1";
const SCROLL_SHOW_PX = 680;

type SmartAuthPromptProps = {
  authenticated: boolean;
  settled?: boolean;
  modalOpen: boolean;
  placement?: "home" | "workspace";
  onOpenAuth: (mode: AuthModalMode) => void;
};

export function SmartAuthPrompt({
  authenticated,
  settled = true,
  modalOpen,
  placement = "workspace",
  onOpenAuth,
}: SmartAuthPromptProps) {
  const { locale } = useI18n();
  const copy = HOME_MESSAGES[locale].smartPrompt;

  const [dismissed, setDismissed] = useState<boolean>(() => {
    if (typeof window === "undefined") return false;
    try {
      return window.sessionStorage.getItem(DISMISSED_KEY) === "1";
    } catch {
      return false;
    }
  });
  const [scrolledDeep, setScrolledDeep] = useState(false);

  useEffect(() => {
    if (authenticated || !settled || modalOpen || dismissed) return;

    const handleScroll = (event: Event) => {
      const target = event.target;
      let scrollTop = window.scrollY || document.documentElement.scrollTop || 0;
      if (target instanceof HTMLElement && target.scrollHeight > target.clientHeight + 40) {
        scrollTop = Math.max(scrollTop, target.scrollTop);
      }
      setScrolledDeep(scrollTop > SCROLL_SHOW_PX);
    };

    window.addEventListener("scroll", handleScroll, { capture: true, passive: true });
    return () => window.removeEventListener("scroll", handleScroll, { capture: true });
  }, [authenticated, dismissed, modalOpen, settled]);

  if (authenticated || !settled || modalOpen || dismissed || !scrolledDeep) return null;

  const dismiss = () => {
    setDismissed(true);
    try {
      window.sessionStorage.setItem(DISMISSED_KEY, "1");
    } catch {
      // Ignore storage restrictions
    }
  };

  const positionClass =
    placement === "home"
      ? "fixed bottom-20 left-4 z-30 max-w-[calc(100vw-2rem)] sm:bottom-5 sm:left-5"
      : "fixed bottom-4 right-4 z-30 max-w-[calc(100vw-2rem)] sm:bottom-5 sm:right-5";

  return (
    <aside
      data-no-i18n="true"
      data-ui="smart-auth-prompt"
      aria-label={copy.ariaLabel}
      className={`${positionClass} flex min-h-11 items-center gap-2 rounded-full border border-border bg-card/95 py-1.5 pl-4 pr-2 text-foreground shadow-lg backdrop-blur-xs fade-in`}
    >
      <button
        type="button"
        onClick={() => onOpenAuth("register")}
        className="inline-flex min-w-0 items-center gap-2 text-xs font-semibold text-foreground transition-colors hover:text-primary sm:text-[13px]"
      >
        <UserPlus size={14} className="shrink-0 text-primary" />
        <span className="truncate">{copy.ctaText}</span>
      </button>
      <button
        type="button"
        onClick={() => onOpenAuth("login")}
        className="group relative shrink-0 overflow-hidden rounded-full border border-primary-on-dark/30 bg-primary px-3.5 py-1.5 text-xs font-semibold text-primary-foreground ring-1 ring-inset ring-white/15 transition-colors hover:bg-primary-hover"
      >
        <VjuButtonOrnament variant="pill" tone="onPrimary" />
        <span className="relative z-10">{copy.signIn}</span>
      </button>
      <button
        type="button"
        aria-label={copy.dismissAria}
        onClick={dismiss}
        className="grid size-6 shrink-0 place-items-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
      >
        <X size={13} />
      </button>
    </aside>
  );
}
