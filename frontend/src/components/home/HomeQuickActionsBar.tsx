"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { FormEvent, useRef, useState } from "react";
import {
  ArrowRight,
  Award,
  CalendarDays,
  LayoutDashboard,
  LogIn,
  SearchCheck,
  Users,
} from "lucide-react";
import { AuthModalMode } from "@/components/auth/AuthModal";
import { useI18n } from "@/providers/I18nContext";
import { SessionUser } from "@/types";

const QUICK_ACTIONS_COPY = {
  vi: {
    sectionAria: "Lối tắt thao tác nhanh",
    clubsTitle: "Ứng tuyển CLB",
    clubsDesc: "Khám phá 12+ CLB & chọn nguyện vọng ban",
    clubsTag: (n?: number) => (n ? `${n}+ CLB` : "12+ CLB"),
    eventsTitle: "Sự kiện & CTV",
    eventsDesc: "Đăng ký tham dự, CTV và điểm danh QR",
    eventsOpenTag: (n: number) => `${n} đang mở`,
    eventsTotalTag: (n: number) => `${n} hoạt động`,
    workspaceTitleAuth: "Không gian của tôi",
    workspaceDescAuth: "Bảng điều khiển, lịch & công việc CLB",
    workspaceTagAuth: "Vào ngay",
    workspaceTitleGuest: "Cổng sinh viên",
    workspaceDescGuest: "Đăng nhập theo dõi đơn, lịch & minh chứng",
    workspaceTagGuest: "Đăng nhập",
    verifyTitle: "Tra cứu Chứng nhận ĐRL",
    verifyDesc: "Xác thực nhanh mã minh chứng sự kiện / CTV",
    verifyPlaceholder: "Nhập mã chứng nhận (VD: VJU-2026-...)",
    verifyAria: "Nhập mã chứng nhận điểm rèn luyện cần tra cứu",
    verifyBtn: "Tra cứu",
    verifyEmptyHint: "Vui lòng nhập mã chứng nhận để kiểm tra.",
  },
  en: {
    sectionAria: "Quick actions",
    clubsTitle: "Join a Club",
    clubsDesc: "Browse 12+ clubs & apply by department",
    clubsTag: (n?: number) => (n ? `${n}+ clubs` : "12+ clubs"),
    eventsTitle: "Events & CTV",
    eventsDesc: "Register, volunteer & check in via QR",
    eventsOpenTag: (n: number) => `${n} open`,
    eventsTotalTag: (n: number) => `${n} activities`,
    workspaceTitleAuth: "My Workspace",
    workspaceDescAuth: "Dashboard, schedule & club Kanban tasks",
    workspaceTagAuth: "Open",
    workspaceTitleGuest: "Student Portal",
    workspaceDescGuest: "Sign in to track applications & proofs",
    workspaceTagGuest: "Sign in",
    verifyTitle: "Verify DRL Certificate",
    verifyDesc: "Instant verification for event & CTV proofs",
    verifyPlaceholder: "Enter certificate code (e.g. VJU-2026-...)",
    verifyAria: "Enter DRL certificate code to verify",
    verifyBtn: "Verify",
    verifyEmptyHint: "Please enter a certificate code to verify.",
  },
  ja: {
    sectionAria: "クイックアクション",
    clubsTitle: "クラブに応募",
    clubsDesc: "12以上のクラブ・希望部署を探す",
    clubsTag: (n?: number) => (n ? `${n}+団体` : "12+団体"),
    eventsTitle: "イベント・CTV",
    eventsDesc: "参加登録・CTV応募・QR出席確認",
    eventsOpenTag: (n: number) => `受付中 ${n}件`,
    eventsTotalTag: (n: number) => `実績 ${n}件`,
    workspaceTitleAuth: "マイスペース",
    workspaceDescAuth: "ダッシュボード・予定・タスク管理",
    workspaceTagAuth: "開く",
    workspaceTitleGuest: "学生ポータル",
    workspaceDescGuest: "ログインして応募状況・証明書を確認",
    workspaceTagGuest: "ログイン",
    verifyTitle: "参加証明書を照会",
    verifyDesc: "イベント・CTV証明コードの真偽を確認",
    verifyPlaceholder: "証明コードを入力（例: VJU-2026-...）",
    verifyAria: "照会する証明コードを入力",
    verifyBtn: "照会",
    verifyEmptyHint: "証明コードを入力してください。",
  },
} as const;

interface HomeQuickActionsBarProps {
  user?: SessionUser;
  totalClubs?: number;
  totalEvents?: number;
  openEventsCount: number;
  openAuthModal: (mode: AuthModalMode) => void;
}

export function HomeQuickActionsBar({
  user,
  totalClubs,
  totalEvents = 0,
  openEventsCount,
  openAuthModal,
}: HomeQuickActionsBarProps) {
  const { locale } = useI18n();
  const c = QUICK_ACTIONS_COPY[locale];
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [certCode, setCertCode] = useState("");
  const [showEmptyHint, setShowEmptyHint] = useState(false);

  const handleVerifySubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const trimmed = certCode.trim();
    if (!trimmed) {
      setShowEmptyHint(true);
      inputRef.current?.focus();
      return;
    }
    setShowEmptyHint(false);
    router.push(`/verify/${encodeURIComponent(trimmed)}`);
  };

  const scrollToSection = (id: string) => (e: React.MouseEvent<HTMLAnchorElement>) => {
    e.preventDefault();
    document.getElementById(id)?.scrollIntoView({ behavior: "smooth" });
  };

  const eventsTag =
    openEventsCount > 0 ? c.eventsOpenTag(openEventsCount) : c.eventsTotalTag(totalEvents);

  return (
    <section
      aria-label={c.sectionAria}
      data-ui="home-quick-actions"
      className="home-band-actions border-b border-slate-200/80"
    >
      <div className="mx-auto max-w-[1380px] px-5 py-5 sm:px-8 sm:py-6 lg:px-12">
      <div className="grid gap-3 lg:grid-cols-12">
        <div className="grid gap-3 sm:grid-cols-3 lg:col-span-7">
          <a
            href="#cau-lac-bo"
            onClick={scrollToSection("cau-lac-bo")}
            className="group flex flex-col justify-between gap-2.5 rounded-2xl border border-slate-200 bg-card p-3.5 shadow-2xs transition-all hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-xs"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="grid size-9 place-items-center rounded-xl bg-accent text-primary">
                <Users size={17} />
              </span>
              <span className="rounded-full bg-secondary px-2.5 py-0.5 text-[11px] font-bold text-slate-700 tabular-nums">
                {c.clubsTag(totalClubs)}
              </span>
            </div>
            <div>
              <p className="flex items-center justify-between gap-1 text-sm font-bold text-foreground group-hover:text-primary">
                <span>{c.clubsTitle}</span>
                <ArrowRight size={14} className="shrink-0 text-primary transition-transform group-hover:translate-x-0.5" />
              </p>
              <p className="mt-0.5 text-xs leading-4.5 text-muted-foreground">{c.clubsDesc}</p>
            </div>
          </a>

          <a
            href="#su-kien-ctv"
            onClick={scrollToSection("su-kien-ctv")}
            className="group flex flex-col justify-between gap-2.5 rounded-2xl border border-slate-200 bg-card p-3.5 shadow-2xs transition-all hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-xs"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="grid size-9 place-items-center rounded-xl bg-accent text-primary">
                <CalendarDays size={17} />
              </span>
              <span
                className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold tabular-nums ${
                  openEventsCount > 0
                    ? "bg-accent text-primary"
                    : "bg-secondary text-slate-700"
                }`}
              >
                {eventsTag}
              </span>
            </div>
            <div>
              <p className="flex items-center justify-between gap-1 text-sm font-bold text-foreground group-hover:text-primary">
                <span>{c.eventsTitle}</span>
                <ArrowRight size={14} className="shrink-0 text-primary transition-transform group-hover:translate-x-0.5" />
              </p>
              <p className="mt-0.5 text-xs leading-4.5 text-muted-foreground">{c.eventsDesc}</p>
            </div>
          </a>

          {user ? (
            <Link
              href="/dashboard"
              className="group flex flex-col justify-between gap-2.5 rounded-2xl border border-slate-200 bg-card p-3.5 shadow-2xs transition-all hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-xs"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="grid size-9 place-items-center rounded-xl bg-accent text-primary">
                  <LayoutDashboard size={17} />
                </span>
                <span className="rounded-full bg-accent px-2.5 py-0.5 text-[11px] font-bold text-primary">
                  {c.workspaceTagAuth}
                </span>
              </div>
              <div>
                <p className="flex items-center justify-between gap-1 text-sm font-bold text-foreground group-hover:text-primary">
                  <span>{c.workspaceTitleAuth}</span>
                  <ArrowRight size={14} className="shrink-0 text-primary transition-transform group-hover:translate-x-0.5" />
                </p>
                <p className="mt-0.5 text-xs leading-4.5 text-muted-foreground">
                  {c.workspaceDescAuth}
                </p>
              </div>
            </Link>
          ) : (
            <button
              type="button"
              onClick={() => openAuthModal("login")}
              className="group flex flex-col justify-between gap-2.5 rounded-2xl border border-slate-200 bg-card p-3.5 text-left shadow-2xs transition-all hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-xs"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="grid size-9 place-items-center rounded-xl bg-accent text-primary">
                  <LogIn size={17} />
                </span>
                <span className="rounded-full bg-secondary px-2.5 py-0.5 text-[11px] font-bold text-slate-700">
                  {c.workspaceTagGuest}
                </span>
              </div>
              <div>
                <p className="flex items-center justify-between gap-1 text-sm font-bold text-foreground group-hover:text-primary">
                  <span>{c.workspaceTitleGuest}</span>
                  <ArrowRight size={14} className="shrink-0 text-primary transition-transform group-hover:translate-x-0.5" />
                </p>
                <p className="mt-0.5 text-xs leading-4.5 text-muted-foreground">
                  {c.workspaceDescGuest}
                </p>
              </div>
            </button>
          )}
        </div>

        <form
          onSubmit={handleVerifySubmit}
          data-ui="home-certificate-verify"
          className="flex flex-col justify-between gap-2.5 rounded-2xl border border-primary/25 bg-card p-3.5 shadow-2xs lg:col-span-5"
        >
          <div className="flex items-start gap-2.5">
            <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary">
              <Award size={18} />
            </span>
            <div className="min-w-0">
              <p className="text-sm font-bold text-foreground">{c.verifyTitle}</p>
              <p className="text-xs leading-4.5 text-muted-foreground">{c.verifyDesc}</p>
            </div>
          </div>

          <div>
            <div className="flex items-center gap-2">
              <input
                ref={inputRef}
                type="text"
                maxLength={64}
                value={certCode}
                onChange={(e) => {
                  setCertCode(e.target.value);
                  if (showEmptyHint) setShowEmptyHint(false);
                }}
                placeholder={c.verifyPlaceholder}
                aria-label={c.verifyAria}
                className="h-9.5 min-w-0 flex-1 rounded-xl border border-slate-300/90 bg-white px-3 font-mono text-xs text-slate-900 placeholder:font-sans placeholder:text-slate-400 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
              />
              <button
                type="submit"
                className="inline-flex h-9.5 shrink-0 items-center gap-1.5 rounded-xl bg-primary px-3.5 text-xs font-semibold text-primary-foreground transition-colors hover:bg-primary-hover"
              >
                <SearchCheck size={14} />
                <span>{c.verifyBtn}</span>
              </button>
            </div>
            {showEmptyHint && (
              <p className="mt-1 text-[11px] font-medium text-primary" role="alert">
                {c.verifyEmptyHint}
              </p>
            )}
          </div>
        </form>
      </div>
      </div>
    </section>
  );
}
