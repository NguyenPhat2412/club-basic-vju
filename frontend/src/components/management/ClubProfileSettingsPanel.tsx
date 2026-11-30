"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  Building2, Check, ChevronDown, Compass, Copy, ExternalLink, Lock, LockOpen, Mail, Megaphone, Save, SlidersHorizontal, Users,
} from "lucide-react";
import type { Club } from "@/lib/api";
import { ClubAvatar, ClubCoverBanner, ClubMediaPickerField } from "@/components/shared/ClubMedia";
import { StatusBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { FormField, Input, Textarea } from "@/components/ui/input";
import { ClubUsageQuotaCard } from "@/components/management/ClubUsageQuotaCard";
import { CLUB_FIELD_LIMITS } from "@/forms/club/club-form";

export function ClubProfileSettingsPanel({
  club,
  clubMedia,
  followersCount,
  canUpdateClub,
  canActivateClub,
  canDeactivateClub,
  canSendNotif,
  name,
  setName,
  activityField,
  setActivityField,
  contactEmail,
  setContactEmail,
  logoUrl,
  setLogoUrl,
  coverUrl,
  setCoverUrl,
  description,
  setDescription,
  requireOpenRecruitmentForm,
  setRequireOpenRecruitmentForm,
  maxApplicationsPerApplicant,
  setMaxApplicationsPerApplicant,
  saving,
  changingStatus,
  onSave,
  onChangeStatus,
  onNotice,
  onError,
}: {
  club: Club;
  clubMedia?: { logo?: string | null; cover?: string | null };
  followersCount: number;
  canUpdateClub: boolean;
  canActivateClub: boolean;
  canDeactivateClub: boolean;
  canSendNotif: boolean;
  name: string;
  setName: (v: string) => void;
  activityField: string;
  setActivityField: (v: string) => void;
  contactEmail: string;
  setContactEmail: (v: string) => void;
  logoUrl: string;
  setLogoUrl: (v: string) => void;
  coverUrl: string;
  setCoverUrl: (v: string) => void;
  description: string;
  setDescription: (v: string) => void;
  requireOpenRecruitmentForm: boolean;
  setRequireOpenRecruitmentForm: (v: boolean) => void;
  maxApplicationsPerApplicant: string;
  setMaxApplicationsPerApplicant: (v: string) => void;
  saving: boolean;
  changingStatus: boolean;
  onSave: () => void;
  onChangeStatus: (status: "ACTIVE" | "INACTIVE") => void;
  onNotice: (msg: string) => void;
  onError: (msg: string) => void;
}) {
  const [copiedApplyLink, setCopiedApplyLink] = useState(false);
  const [actionsOpen, setActionsOpen] = useState(false);
  const actionsMenuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!actionsOpen) return;
    const onPointerDown = (e: MouseEvent) => {
      if (actionsMenuRef.current && !actionsMenuRef.current.contains(e.target as Node)) {
        setActionsOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setActionsOpen(false);
    };
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [actionsOpen]);

  const copyApplyLink = async () => {
    if (typeof window === "undefined") return;
    const url = `${window.location.origin}/clubs/${club.id}/apply`;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedApplyLink(true);
      setActionsOpen(false);
      onNotice("Đã sao chép liên kết tuyển quân CLB.");
      window.setTimeout(() => setCopiedApplyLink(false), 2000);
    } catch {
      onError("Không thể sao chép liên kết. Vui lòng thử lại.");
    }
  };

  return (
    <div className="space-y-4">
      <section className="rounded-xl border border-border/60 bg-card shadow-2xs">
        <ClubCoverBanner
          name={name || club.name}
          code={club.code}
          coverUrl={coverUrl || club.coverUrl}
          fallbackUrl={clubMedia?.cover ?? undefined}
          className="h-36 w-full rounded-t-xl sm:h-44"
        >
          <div className="absolute right-3 top-3 flex items-center gap-1.5">
            <span className="inline-flex items-center gap-1 rounded-full bg-card/95 px-2.5 py-0.5 text-[11px] font-bold text-slate-800 shadow-xs">
              <Users size={11} className="text-primary" />
              <span>{followersCount} người theo dõi</span>
            </span>
            <StatusBadge status={club.status} />
          </div>
        </ClubCoverBanner>

        <div className="flex flex-col gap-3 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between sm:gap-4 sm:px-5">
          <div className="flex min-w-0 flex-1 items-center gap-3.5">
            <ClubAvatar
              name={name || club.name}
              code={club.code}
              logoUrl={logoUrl || club.logoUrl}
              fallbackUrl={clubMedia?.logo ?? undefined}
              size="lg"
              className="relative z-10 -mt-10 shrink-0 border-4 border-card shadow-sm sm:-mt-12"
            />
            <div className="min-w-0 flex-1">
              <h3 className="truncate text-base font-extrabold tracking-tight text-foreground sm:text-lg" title={name || club.name}>
                {name || club.name}
              </h3>
              <p className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-muted-foreground">
                <span className="font-mono font-bold text-primary">{club.code}</span>
                {activityField && <span>· {activityField}</span>}
                <span>· {followersCount} người theo dõi</span>
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center justify-end gap-2">
            <div ref={actionsMenuRef} className="relative">
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="h-8 gap-1.5"
                aria-haspopup="menu"
                aria-expanded={actionsOpen}
                data-ui="club-settings-actions-trigger"
                onClick={() => setActionsOpen((prev) => !prev)}
              >
                <SlidersHorizontal size={13} className="text-primary" />
                <span>Tác vụ CLB</span>
                <ChevronDown size={13} className={actionsOpen ? "rotate-180 transition-transform" : "transition-transform"} />
              </Button>

              {actionsOpen && (
                <div
                  role="menu"
                  data-ui="club-settings-actions-menu"
                  className="absolute right-0 top-full z-30 mt-1.5 w-56 rounded-xl border border-border bg-card p-1.5 shadow-lg fade-in"
                >
                  <button
                    type="button"
                    role="menuitem"
                    onClick={copyApplyLink}
                    className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-xs font-medium text-foreground transition-colors hover:bg-muted"
                  >
                    {copiedApplyLink ? <Check size={14} className="shrink-0 text-primary" /> : <Copy size={14} className="shrink-0 text-muted-foreground" />}
                    <span>{copiedApplyLink ? "Đã sao chép" : "Link tuyển quân"}</span>
                  </button>

                  <Link
                    href={`/clubs/${club.id}`}
                    role="menuitem"
                    onClick={() => setActionsOpen(false)}
                    className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-xs font-medium text-foreground transition-colors hover:bg-muted"
                  >
                    <ExternalLink size={14} className="shrink-0 text-muted-foreground" />
                    <span>Xem trang công khai</span>
                  </Link>

                  {canSendNotif && (
                    <Link
                      href={`/notifications?tab=campaigns&clubId=${club.id}`}
                      role="menuitem"
                      onClick={() => setActionsOpen(false)}
                      className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-xs font-semibold text-primary transition-colors hover:bg-accent"
                    >
                      <Megaphone size={14} className="shrink-0 text-primary" />
                      <span>Phát thông báo CLB</span>
                    </Link>
                  )}

                  {(canActivateClub || canDeactivateClub) && (
                    <div className="my-1 border-t border-border/60" />
                  )}

                  {canActivateClub && (
                    <button
                      type="button"
                      role="menuitem"
                      disabled={changingStatus}
                      onClick={() => {
                        setActionsOpen(false);
                        onChangeStatus("ACTIVE");
                      }}
                      className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-xs font-medium text-foreground transition-colors hover:bg-muted disabled:opacity-50"
                    >
                      <LockOpen size={14} className="shrink-0 text-primary" />
                      <span>Kích hoạt lại</span>
                    </button>
                  )}

                  {canDeactivateClub && (
                    <button
                      type="button"
                      role="menuitem"
                      disabled={changingStatus}
                      onClick={() => {
                        setActionsOpen(false);
                        if (confirm(`Ngừng hoạt động câu lạc bộ ${club.name}?`)) {
                          onChangeStatus("INACTIVE");
                        }
                      }}
                      className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-xs font-semibold text-destructive transition-colors hover:bg-destructive/10 disabled:opacity-50"
                    >
                      <Lock size={14} className="shrink-0 text-destructive" />
                      <span>Ngừng hoạt động</span>
                    </button>
                  )}
                </div>
              )}
            </div>

            {canUpdateClub && (
              <Button size="sm" className="h-8" disabled={!name.trim() || saving} onClick={onSave}>
                <Save size={13} /> {saving ? "Đang lưu…" : "Lưu thay đổi"}
              </Button>
            )}
          </div>
        </div>
      </section>

      <div className="grid items-start gap-4 lg:grid-cols-[310px_minmax(0,1fr)]">
        <aside className="space-y-4">
          <section className="rounded-xl border border-border/60 bg-card p-4">
            <h4 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Giới thiệu</h4>
            <p className="mt-2 text-xs leading-5 text-foreground/90">
              {description.trim() || "Chưa có mô tả giới thiệu ngắn cho câu lạc bộ."}
            </p>
            <dl className="mt-3.5 space-y-2 border-t border-border/50 pt-3 text-xs">
              <div className="flex items-center gap-2 text-muted-foreground">
                <Building2 size={14} className="shrink-0 text-primary" />
                <span>Mã đơn vị:</span>
                <strong className="font-mono font-bold text-foreground">{club.code}</strong>
              </div>
              <div className="flex items-center gap-2 text-muted-foreground">
                <Compass size={14} className="shrink-0 text-primary" />
                <span>Lĩnh vực:</span>
                <strong className="truncate font-semibold text-foreground">{activityField || "Chưa cập nhật"}</strong>
              </div>
              <div className="flex items-center gap-2 text-muted-foreground">
                <Mail size={14} className="shrink-0 text-primary" />
                <span className="truncate font-medium text-foreground">{contactEmail || "Chưa có email liên hệ"}</span>
              </div>
            </dl>
          </section>
          <ClubUsageQuotaCard clubId={club.id} />
        </aside>

        {canUpdateClub && (
          <section className="divide-y divide-border/50 rounded-xl border border-border/60 bg-card">
            <div className="space-y-3 p-4 sm:p-5">
              <h4 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Thông tin cơ bản</h4>
              <div className="grid gap-3 sm:grid-cols-3">
                <div className="sm:col-span-2">
                  <FormField label="Tên câu lạc bộ" required counter={{ value: name, max: CLUB_FIELD_LIMITS.name }}>
                    <Input value={name} maxLength={CLUB_FIELD_LIMITS.name} onChange={(e) => setName(e.target.value)} placeholder="Nhập tên câu lạc bộ" />
                  </FormField>
                </div>
                <FormField label="Mã CLB">
                  <Input value={club.code} maxLength={CLUB_FIELD_LIMITS.code} disabled />
                </FormField>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <FormField label="Lĩnh vực hoạt động" counter={{ value: activityField, max: CLUB_FIELD_LIMITS.activityField }}>
                  <Input value={activityField} maxLength={CLUB_FIELD_LIMITS.activityField} onChange={(e) => setActivityField(e.target.value)} placeholder="Học thuật, Thể thao, Nghệ thuật…" />
                </FormField>
                <FormField label="Email liên hệ">
                  <Input type="email" value={contactEmail} maxLength={CLUB_FIELD_LIMITS.contactEmail} onChange={(e) => setContactEmail(e.target.value)} placeholder="clb@vju.ac.vn" />
                </FormField>
              </div>
            </div>

            <div className="space-y-2.5 p-4 sm:p-5">
              <h4 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Tiểu sử &amp; Giới thiệu ngắn</h4>
              <FormField
                label="Mô tả câu lạc bộ"
                counter={{ value: description, max: CLUB_FIELD_LIMITS.description }}
                hint="Hiển thị ở cột Giới thiệu và thẻ khám phá CLB (tối đa 300 ký tự)."
              >
                <Textarea rows={3} className="min-h-20 py-2" value={description} maxLength={CLUB_FIELD_LIMITS.description} onChange={(e) => setDescription(e.target.value)} placeholder="Giới thiệu ngắn gọn về sứ mệnh và hoạt động của CLB…" />
              </FormField>
            </div>

            <div className="space-y-3 p-4 sm:p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h4 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Cài đặt Tuyển thành viên</h4>
                <Link href={`/management?tab=forms&clubId=${club.id}`} className="text-xs font-semibold text-primary hover:underline">
                  Quản lý Đợt tuyển &amp; Biểu mẫu →
                </Link>
              </div>
              <label className="flex cursor-pointer items-start gap-2.5 rounded-lg border border-border/70 bg-muted/20 p-3 text-xs">
                <input type="checkbox" className="mt-0.5 size-4 accent-primary" checked={requireOpenRecruitmentForm} onChange={(e) => setRequireOpenRecruitmentForm(e.target.checked)} />
                <span>
                  <strong className="block text-foreground">Bắt buộc mở Đợt tuyển mới cho sinh viên nộp đơn</strong>
                  <span className="text-[11px] text-muted-foreground">Khi bật, sinh viên chỉ nộp được hồ sơ trong thời gian CLB có biểu mẫu trạng thái OPEN.</span>
                </span>
              </label>
              <FormField label="Giới hạn tối đa số lần 1 sinh viên được nộp đơn vào CLB" hint="Để trống = không giới hạn cấp CLB (vẫn áp dụng giới hạn theo từng đợt tuyển và cài đặt toàn hệ thống).">
                <Input type="number" min={1} max={20} value={maxApplicationsPerApplicant} onChange={(e) => setMaxApplicationsPerApplicant(e.target.value)} placeholder="VD: 2 (để trống = không giới hạn)" />
              </FormField>
            </div>

            <div className="space-y-3 p-4 sm:p-5">
              <h4 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Ảnh đại diện &amp; Ảnh bìa</h4>
              <div className="grid gap-3 sm:grid-cols-2">
                <ClubMediaPickerField
                  label="Logo CLB"
                  value={logoUrl}
                  onChange={setLogoUrl}
                  kind="logo"
                  clubId={club.id}
                  clubCode={club.code}
                  onUploaded={(updated) => {
                    setLogoUrl(updated.logoUrl ?? "");
                    onNotice("Đã cập nhật logo.");
                    onError("");
                  }}
                />
                <ClubMediaPickerField
                  label="Ảnh bìa CLB"
                  value={coverUrl}
                  onChange={setCoverUrl}
                  kind="cover"
                  clubId={club.id}
                  clubCode={club.code}
                  onUploaded={(updated) => {
                    setCoverUrl(updated.coverUrl ?? "");
                    onNotice("Đã cập nhật ảnh bìa.");
                    onError("");
                  }}
                />
              </div>
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
