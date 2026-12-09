"use client";

import { ChangeEvent, useMemo, useRef, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Check, Copy, History, Mail, QrCode, Send, Upload } from "lucide-react";
import { apiModel, Department } from "@/lib/api";
import { qk } from "@/lib/api/query-keys";
import type { BatchClubInvitationResult, ClubInvitationType } from "@/types/application/application.types";
import { parseInvitationInput } from "@/forms/application/invitation-helpers";
import { ModalShell } from "@/components/shared/Overlays";
import { describeError } from "@/components/shared/ListPage";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { FormField, Input, Select, Textarea } from "@/components/ui/input";
import { toast } from "@/components/ui/toast";
import { cn } from "@/lib/utils";
import { ClubInvitationsHistoryPanel, ClubShareLinkQrPanel } from "./ClubInvitationsPanels";

type ModalTab = "email" | "link" | "history";

const SKIP_REASON_LABEL: Record<string, string> = {
  INVALID_EMAIL: "Email không hợp lệ",
  DUPLICATE_IN_REQUEST: "Trùng trong danh sách",
  ALREADY_ACTIVE_MEMBER: "Đã là thành viên CLB",
};

export function ClubInvitationsModal({
  open,
  clubId,
  clubName,
  departments,
  defaultInviteType = "JOIN_DIRECT",
  canJoinDirect = true,
  onClose,
}: {
  open: boolean;
  clubId: string;
  clubName?: string;
  departments: Department[];
  defaultInviteType?: ClubInvitationType;
  canJoinDirect?: boolean;
  onClose: () => void;
}) {
  const qc = useQueryClient();
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [tab, setTab] = useState<ModalTab>("email");
  const [inviteType, setInviteType] = useState<ClubInvitationType>(canJoinDirect ? defaultInviteType : "APPLY_FORM");
  const [departmentId, setDepartmentId] = useState("");
  const [rawEmails, setRawEmails] = useState("");
  const [note, setNote] = useState("");
  const [expiresInDays, setExpiresInDays] = useState("7");
  const [lastResult, setLastResult] = useState<BatchClubInvitationResult | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const parsed = useMemo(() => parseInvitationInput(rawEmails), [rawEmails]);

  const sendMutation = useMutation({
    mutationFn: () =>
      apiModel.createClubInvitations(clubId, {
        emails: parsed.entries,
        inviteType,
        departmentId: departmentId || undefined,
        note: note.trim() || undefined,
        expiresInDays: Math.min(30, Math.max(1, Number(expiresInDays) || 7)),
      }),
    onSuccess: (res) => {
      setLastResult(res);
      setRawEmails("");
      qc.invalidateQueries({ queryKey: qk.clubInvitations(clubId) });
      toast.success(`Đã tạo ${res.created.length} lời mời${res.skipped.length ? ` · Bỏ qua ${res.skipped.length}` : ""}.`);
    },
    onError: (err) => toast.error(describeError(err)),
  });

  const copyText = async (value: string, key: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      toast.success("Đã sao chép liên kết!");
      setTimeout(() => setCopiedKey((cur) => (cur === key ? null : cur)), 1800);
    } catch {
      toast.error("Không thể sao chép tự động, vui lòng bôi đen liên kết.");
    }
  };

  const handleCsvUpload = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const content = typeof reader.result === "string" ? reader.result : "";
      if (!content.trim()) { toast.error("Tệp CSV trống."); return; }
      setRawEmails((prev) => (prev.trim() ? `${prev.trim()}\n${content.trim()}` : content.trim()));
      toast.success(`Đã đọc danh sách từ tệp ${file.name}.`);
    };
    reader.readAsText(file, "UTF-8");
    e.target.value = "";
  };

  if (!open) return null;

  return (
    <ModalShell
      open={open}
      title={clubName ? `Mời tham gia — ${clubName}` : "Mời tham gia qua Email & Link tuyển quân"}
      onClose={onClose}
      size="lg"
    >
      <div className="space-y-4">
        <div className="inline-flex w-full rounded-lg border border-border bg-secondary/70 p-0.5 sm:w-auto" role="tablist">
          {([["email", "Gửi Email / CSV", Mail], ["link", "Link & Mã QR", QrCode], ["history", "Đã gửi", History]] as const).map(([id, label, Icon]) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={tab === id}
              onClick={() => setTab(id)}
              className={cn(
                "inline-flex flex-1 items-center justify-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors sm:flex-none",
                tab === id ? "bg-card text-primary shadow-2xs" : "text-muted-foreground hover:text-foreground",
              )}
            >
              <Icon size={13} /> {label}
            </button>
          ))}
        </div>

        {tab === "email" && (
          <div className="space-y-3.5">
            <div className="grid gap-2.5 sm:grid-cols-2">
              {canJoinDirect && (
                <button
                  type="button"
                  onClick={() => setInviteType("JOIN_DIRECT")}
                  className={cn("rounded-xl border p-3 text-left transition-colors", inviteType === "JOIN_DIRECT" ? "border-primary bg-primary/5" : "border-border bg-card hover:bg-secondary/40")}
                >
                  <p className="text-xs font-bold text-foreground">Mời gia nhập thẳng</p>
                  <p className="mt-0.5 text-[11px] text-muted-foreground">Thành viên cũ / đã duyệt — bấm link là vào CLB ngay, không cần nộp đơn.</p>
                </button>
              )}
              <button
                type="button"
                onClick={() => setInviteType("APPLY_FORM")}
                className={cn("rounded-xl border p-3 text-left transition-colors", inviteType === "APPLY_FORM" ? "border-primary bg-primary/5" : "border-border bg-card hover:bg-secondary/40")}
              >
                <p className="text-xs font-bold text-foreground">Mời điền đơn ứng tuyển</p>
                <p className="mt-0.5 text-[11px] text-muted-foreground">Gửi link định danh dẫn thẳng tới biểu mẫu tuyển quân (kèm phân ban gợi ý).</p>
              </button>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <FormField label="Phân ban dự kiến">
                <Select value={departmentId} onChange={(e) => setDepartmentId(e.target.value)}>
                  <option value="">Toàn CLB (không gắn sẵn ban)</option>
                  {departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
                </Select>
              </FormField>
              <FormField label="Hiệu lực lời mời (ngày)">
                <Input type="number" min={1} max={30} value={expiresInDays} onChange={(e) => setExpiresInDays(e.target.value)} />
              </FormField>
            </div>

            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="text-xs font-semibold text-foreground">
                  Danh sách Email (tối đa 50 người/lượt) <span className="text-destructive">*</span>
                </label>
                <div>
                  <input ref={fileRef} type="file" accept=".csv,.txt,text/csv" className="hidden" onChange={handleCsvUpload} />
                  <Button type="button" size="sm" variant="outline" className="h-7 px-2.5 text-[11px]" onClick={() => fileRef.current?.click()}>
                    <Upload size={12} /> Nhập từ tệp .CSV
                  </Button>
                </div>
              </div>
              <Textarea
                rows={4}
                value={rawEmails}
                onChange={(e) => setRawEmails(e.target.value)}
                placeholder={"Dán email cách nhau bằng dấu phẩy hoặc xuống dòng, hoặc tải file .csv (cột email, họ tên):\n22110001@st.vju.ac.vn\nNguyễn Minh Anh, 22110002@st.vju.ac.vn"}
              />
              <div className="flex flex-wrap items-center gap-2 text-[11px]">
                <Badge tone={parsed.entries.length > 0 ? "success" : "neutral"} dot={false}>{parsed.entries.length} email hợp lệ</Badge>
                {parsed.invalid.length > 0 && <Badge tone="pending" dot={false}>{parsed.invalid.length} dòng chưa đúng định dạng</Badge>}
              </div>
            </div>

            <FormField label="Lời nhắn kèm theo trong email">
              <Input maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} placeholder="VD: Chào mừng bạn đến với Gen mới của CLB! Bấm liên kết để tham gia ngay." />
            </FormField>

            <div className="flex justify-end gap-2 border-t border-border pt-3">
              <Button type="button" variant="outline" size="sm" onClick={onClose}>Đóng</Button>
              <Button type="button" size="sm" disabled={parsed.entries.length === 0 || parsed.entries.length > 50 || sendMutation.isPending} onClick={() => sendMutation.mutate()}>
                <Send size={13} />
                {sendMutation.isPending ? "Đang tạo & gửi email..." : `Gửi ${parsed.entries.length || ""} lời mời`}
              </Button>
            </div>

            {lastResult && (
              <div className="space-y-2 rounded-xl border border-primary/25 bg-primary/5 p-3">
                <p className="text-xs font-bold text-primary">
                  Đã tạo {lastResult.created.length} lời mời (đã xếp hàng gửi {lastResult.emailsQueued} email)
                </p>
                {lastResult.created.length > 0 && (
                  <ul className="max-h-40 space-y-1.5 overflow-y-auto">
                    {lastResult.created.map((inv) => (
                      <li key={inv.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-card px-2.5 py-1.5 text-xs">
                        <div className="min-w-0">
                          <span className="font-semibold text-foreground">{inv.email}</span>
                          {inv.inviteeName && <span className="ml-1.5 text-muted-foreground">({inv.inviteeName})</span>}
                        </div>
                        {inv.inviteUrl && (
                          <Button type="button" size="sm" variant="outline" className="h-7 px-2 text-[11px]" onClick={() => copyText(inv.inviteUrl!, inv.id)}>
                            {copiedKey === inv.id ? <Check size={12} /> : <Copy size={12} />}
                            {copiedKey === inv.id ? "Đã chép" : "Chép link mời"}
                          </Button>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
                {lastResult.skipped.length > 0 && (
                  <p className="text-[11px] text-amber-800">
                    Bỏ qua: {lastResult.skipped.map((s) => `${s.input} (${SKIP_REASON_LABEL[s.reason] ?? s.reason})`).join(", ")}
                  </p>
                )}
              </div>
            )}
          </div>
        )}

        {tab === "link" && <ClubShareLinkQrPanel clubId={clubId} departments={departments} copiedKey={copiedKey} onCopy={copyText} />}
        {tab === "history" && <ClubInvitationsHistoryPanel clubId={clubId} onCopy={copyText} />}
      </div>
    </ModalShell>
  );
}
