"use client";

import Link from "next/link";
import { FormEvent, useState } from "react";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Bug, CheckCircle2, LifeBuoy, Save, Search, Settings, ShieldAlert, X } from "lucide-react";
import { apiModel, describeError } from "@/lib/api";
import { qk } from "@/lib/api/query-keys";
import { useSession } from "@/hooks/useSession";
import { ListPage } from "@/components/shared/ListPage";
import { Pagination } from "@/components/shared/Pagination";
import { EmptyState, ErrorState, LoadingRows, Notice } from "@/components/shared/States";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { FormField, Input, Select, Textarea } from "@/components/ui/input";
import { formatDateTime } from "@/lib/utils";
import type {
  SupportTicketCategory,
  SupportTicketItem,
  SupportTicketSeverity,
  SupportTicketStatus,
} from "@/types";
import {
  SUPPORT_CATEGORY_LABELS,
  SUPPORT_SEVERITY_LABELS,
  SUPPORT_STATUS_LABELS,
} from "./support-utils";
import { SupportScreenshotPreview } from "./SupportScreenshotPreview";

const LIMIT = 20;

export function AdminSupportTicketsView() {
  const session = useSession();
  const queryClient = useQueryClient();
  const canView = session.can("support.ticket.view");
  const canManage = session.can("support.ticket.manage");
  const canOpenSettings = session.can("setting.view");

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("");
  const [severityFilter, setSeverityFilter] = useState("");
  const [offset, setOffset] = useState(0);
  const [selected, setSelected] = useState<SupportTicketItem | null>(null);
  const [nextStatus, setNextStatus] = useState<SupportTicketStatus>("IN_PROGRESS");
  const [nextSeverity, setNextSeverity] = useState<SupportTicketSeverity>("MEDIUM");
  const [adminNote, setAdminNote] = useState("");
  const [notice, setNotice] = useState("");

  const query = useQuery({
    queryKey: qk.adminSupportTickets(statusFilter, categoryFilter, severityFilter, search, offset),
    queryFn: () =>
      apiModel.adminSupportTickets({
        status: statusFilter || undefined,
        category: categoryFilter || undefined,
        severity: severityFilter || undefined,
        search: search.trim() || undefined,
        offset,
        limit: LIMIT,
      }),
    placeholderData: keepPreviousData,
    enabled: session.ready && canView,
  });

  const updateMutation = useMutation({
    mutationFn: () => {
      if (!selected) throw new Error("No ticket selected");
      return apiModel.updateAdminSupportTicket(selected.id, {
        status: nextStatus,
        severity: nextSeverity,
        adminNote: adminNote.trim() || null,
      });
    },
    onSuccess: (updated) => {
      setNotice(`Đã cập nhật phiếu ${updated.ticketCode} → ${SUPPORT_STATUS_LABELS[updated.status]}.`);
      setSelected(updated);
      queryClient.invalidateQueries({ queryKey: qk.adminSupportTickets() });
      queryClient.invalidateQueries({ queryKey: qk.mySupportTickets() });
    },
  });

  if (session.ready && !canView) {
    return (
      <ListPage title="Quản lý Báo lỗi & Hỗ trợ">
        <div className="w-full min-w-0 px-3 py-3 sm:px-5 sm:py-4 lg:px-6">
          <EmptyState icon={<ShieldAlert />} title="Bạn không có quyền xem danh sách báo lỗi & hỗ trợ" />
        </div>
      </ListPage>
    );
  }

  const openTicket = (ticket: SupportTicketItem) => {
    setSelected(ticket);
    setNextStatus(ticket.status);
    setNextSeverity(ticket.severity);
    setAdminNote(ticket.adminNote ?? "");
  };

  const handleSave = (e: FormEvent) => {
    e.preventDefault();
    if (!canManage || !selected) return;
    updateMutation.mutate();
  };

  const summary = query.data?.summary;

  return (
    <ListPage title="Quản lý Báo lỗi & Hỗ trợ">
      <div className="w-full min-w-0 space-y-4 px-3 py-3 pb-16 sm:px-5 sm:py-4 lg:px-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs text-muted-foreground">
            Tiếp nhận, phân loại và phản hồi các lỗi hệ thống hoặc yêu cầu hỗ trợ từ người dùng.
          </p>
          {canOpenSettings && (
            <Link
              href="/settings"
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border bg-card px-3 text-xs font-semibold text-foreground hover:bg-muted"
            >
              <Settings size={14} className="text-primary" /> Cấu hình link Support
            </Link>
          )}
        </div>
        {notice && <Notice tone="success">{notice}</Notice>}

        {summary && (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
            {[
              { label: "Tổng phiếu", value: summary.total, accent: false },
              { label: "Mới tiếp nhận", value: summary.openCount, accent: true },
              { label: "Đang xử lý", value: summary.inProgressCount, accent: false },
              { label: "Đã khắc phục", value: summary.resolvedCount, accent: false },
              { label: "Nghiêm trọng đang mở", value: summary.activeCriticalCount, accent: summary.activeCriticalCount > 0 },
            ].map((item) => (
              <div key={item.label} className="rounded-xl border border-border bg-card p-3.5 shadow-2xs">
                <p className="text-[11px] font-medium text-muted-foreground">{item.label}</p>
                <p
                  className={`mt-1 font-serif text-2xl font-bold tabular-nums ${
                    item.accent ? "text-primary" : "text-foreground"
                  }`}
                >
                  {item.value}
                </p>
              </div>
            ))}
          </div>
        )}

        <div className="grid gap-2.5 rounded-xl border border-border bg-card p-3.5 sm:grid-cols-4">
          <div className="relative sm:col-span-1">
            <Search size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
            <Input
              className="pl-8"
              maxLength={120}
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setOffset(0);
              }}
              placeholder="Tìm mã phiếu, tiêu đề, email…"
            />
          </div>
          <Select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setOffset(0);
            }}
          >
            <option value="">Tất cả trạng thái</option>
            {(Object.keys(SUPPORT_STATUS_LABELS) as SupportTicketStatus[]).map((k) => (
              <option key={k} value={k}>
                {SUPPORT_STATUS_LABELS[k]}
              </option>
            ))}
          </Select>
          <Select
            value={categoryFilter}
            onChange={(e) => {
              setCategoryFilter(e.target.value);
              setOffset(0);
            }}
          >
            <option value="">Tất cả phân loại</option>
            {(Object.keys(SUPPORT_CATEGORY_LABELS) as SupportTicketCategory[]).map((k) => (
              <option key={k} value={k}>
                {SUPPORT_CATEGORY_LABELS[k]}
              </option>
            ))}
          </Select>
          <Select
            value={severityFilter}
            onChange={(e) => {
              setSeverityFilter(e.target.value);
              setOffset(0);
            }}
          >
            <option value="">Tất cả mức độ</option>
            {(Object.keys(SUPPORT_SEVERITY_LABELS) as SupportTicketSeverity[]).map((k) => (
              <option key={k} value={k}>
                {SUPPORT_SEVERITY_LABELS[k]}
              </option>
            ))}
          </Select>
        </div>

        <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_360px]">
          <div className="space-y-2.5">
            {query.isPending ? (
              <LoadingRows rows={4} />
            ) : query.isError ? (
              <ErrorState message={describeError(query.error)} onRetry={() => query.refetch()} />
            ) : (query.data?.items.length ?? 0) === 0 ? (
              <EmptyState icon={<LifeBuoy />} title="Chưa có phiếu báo lỗi nào khớp bộ lọc" />
            ) : (
              <>
                {query.data?.items.map((ticket) => {
                  const active = selected?.id === ticket.id;
                  return (
                    <button
                      key={ticket.id}
                      type="button"
                      onClick={() => openTicket(ticket)}
                      className={`w-full rounded-xl border p-4 text-left transition-colors ${
                        active
                          ? "border-primary bg-accent/40 shadow-xs"
                          : "border-border bg-card hover:border-primary/35"
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <code className="rounded bg-secondary px-1.5 py-0.5 font-mono text-[11px] font-bold text-primary">
                            {ticket.ticketCode}
                          </code>
                          <Badge
                            tone={
                              ticket.status === "RESOLVED" || ticket.status === "CLOSED"
                                ? "primary"
                                : ticket.status === "IN_PROGRESS"
                                  ? "pending"
                                  : "neutral"
                            }
                            dot={false}
                          >
                            {SUPPORT_STATUS_LABELS[ticket.status]}
                          </Badge>
                          <Badge
                            tone={ticket.severity === "CRITICAL" || ticket.severity === "HIGH" ? "danger" : "neutral"}
                            dot={false}
                          >
                            {SUPPORT_SEVERITY_LABELS[ticket.severity]}
                          </Badge>
                        </div>
                        <span className="text-[11px] text-muted-foreground" data-no-i18n="true">
                          {formatDateTime(ticket.createdAt)}
                        </span>
                      </div>
                      <h3 className="mt-2 text-sm font-bold text-foreground">{ticket.title}</h3>
                      <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">{ticket.description}</p>
                      <p className="mt-2 text-[11px] text-muted-foreground">
                        Người gửi: <strong className="text-foreground">{ticket.reporterName || ticket.reporterEmail}</strong>
                        {ticket.pagePath ? ` · ${ticket.pagePath}` : ""}
                      </p>
                    </button>
                  );
                })}

                <Pagination
                  offset={offset}
                  limit={LIMIT}
                  total={query.data?.total ?? 0}
                  onOffset={setOffset}
                />
              </>
            )}
          </div>

          <aside className="rounded-2xl border border-border bg-card p-4 shadow-2xs">
            {!selected ? (
              <div className="flex flex-col items-center justify-center py-12 text-center text-xs text-muted-foreground">
                <Bug size={24} className="mb-2 text-primary" />
                <p>Chọn một phiếu báo lỗi ở danh sách bên trái để xem chi tiết và xử lý.</p>
              </div>
            ) : (
              <form onSubmit={handleSave} className="space-y-3.5">
                <div className="flex items-start justify-between gap-2 border-b border-border pb-3">
                  <div>
                    <code className="font-mono text-xs font-bold text-primary">{selected.ticketCode}</code>
                    <h3 className="mt-0.5 text-sm font-bold text-foreground">{selected.title}</h3>
                  </div>
                  <button
                    type="button"
                    aria-label="Đóng chi tiết"
                    onClick={() => setSelected(null)}
                    className="grid size-7 place-items-center rounded-md text-muted-foreground hover:bg-muted"
                  >
                    <X size={14} />
                  </button>
                </div>

                <div className="space-y-1.5 rounded-xl bg-secondary/50 p-3 text-xs">
                  <p>
                    <span className="text-muted-foreground">Người báo lỗi:</span>{" "}
                    <strong>{selected.reporterName}</strong> ({selected.reporterEmail})
                  </p>
                  <p>
                    <span className="text-muted-foreground">Phân loại:</span>{" "}
                    {SUPPORT_CATEGORY_LABELS[selected.category]}
                  </p>
                  {selected.pagePath && (
                    <p>
                      <span className="text-muted-foreground">Trang gặp lỗi:</span>{" "}
                      <code className="font-mono text-[11px]" data-no-i18n="true">{selected.pagePath}</code>
                    </p>
                  )}
                  <p className="whitespace-pre-line pt-1 text-foreground">{selected.description}</p>
                  <SupportScreenshotPreview ticket={selected} />
                </div>

                {updateMutation.isError && <Notice tone="error">{describeError(updateMutation.error)}</Notice>}

                <FormField label="Trạng thái xử lý">
                  <Select
                    disabled={!canManage}
                    value={nextStatus}
                    onChange={(e) => setNextStatus(e.target.value as SupportTicketStatus)}
                  >
                    {(Object.keys(SUPPORT_STATUS_LABELS) as SupportTicketStatus[]).map((k) => (
                      <option key={k} value={k}>
                        {SUPPORT_STATUS_LABELS[k]}
                      </option>
                    ))}
                  </Select>
                </FormField>

                <FormField label="Mức độ ưu tiên">
                  <Select
                    disabled={!canManage}
                    value={nextSeverity}
                    onChange={(e) => setNextSeverity(e.target.value as SupportTicketSeverity)}
                  >
                    {(Object.keys(SUPPORT_SEVERITY_LABELS) as SupportTicketSeverity[]).map((k) => (
                      <option key={k} value={k}>
                        {SUPPORT_SEVERITY_LABELS[k]}
                      </option>
                    ))}
                  </Select>
                </FormField>

                <FormField label="Ghi chú phản hồi cho người dùng">
                  <Textarea
                    rows={4}
                    maxLength={2000}
                    disabled={!canManage}
                    value={adminNote}
                    onChange={(e) => setAdminNote(e.target.value)}
                    placeholder="Ghi rõ hướng dẫn khắc phục hoặc phiên bản đã sửa lỗi…"
                  />
                </FormField>

                {selected.resolvedAt && (
                  <p className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                    <CheckCircle2 size={12} className="text-primary" />
                    <span>
                      Xử lý lúc {formatDateTime(selected.resolvedAt)}
                      {selected.resolvedByName ? ` bởi ${selected.resolvedByName}` : ""}
                    </span>
                  </p>
                )}

                {canManage ? (
                  <Button type="submit" size="sm" className="w-full" disabled={updateMutation.isPending}>
                    <Save size={13} />
                    {updateMutation.isPending ? "Đang cập nhật…" : "Lưu cập nhật phiếu"}
                  </Button>
                ) : (
                  <p className="text-center text-xs text-muted-foreground">
                    Bạn chỉ có quyền xem (cần quyền support.ticket.manage để xử lý).
                  </p>
                )}
              </form>
            )}
          </aside>
        </div>
      </div>
    </ListPage>
  );
}
