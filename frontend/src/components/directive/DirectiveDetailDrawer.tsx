"use client";

import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Award, BellRing, CheckCircle2, ClipboardCheck, Send, XCircle } from "lucide-react";
import { directivesApi } from "@/api/directive/directives.api";
import { describeError } from "@/components/shared/ListPage";
import { ModalShell } from "@/components/shared/Overlays";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { FormField, Input, Select, Textarea } from "@/components/ui/input";
import { qk } from "@/lib/api/query-keys";
import { formatDateTime } from "@/lib/utils";
import type { ClubEvent } from "@/lib/api";
import {
  ASSIGNMENT_STATUS_LABELS,
  DIRECTIVE_SOURCE_LABELS,
  DIRECTIVE_STATUS_LABELS,
  EVALUATION_RATING_LABELS,
  type DirectiveAssignment,
  type DirectiveAssignmentStatus,
  type DirectiveEvaluationRating,
  type YouthUnionDirective,
} from "@/types/directive/directive.types";

const assignTone = (s: DirectiveAssignmentStatus) =>
  s === "EVALUATED" ? "success"
    : s === "SUBMITTED" || s === "IN_PROGRESS" || s === "ACCEPTED" ? "primary"
    : s === "DECLINED" ? "danger"
    : "neutral";

export function DirectiveDetailDrawer({
  directive,
  activeClubId,
  clubEvents,
  isYouthUnionScope,
  canManage,
  canEvaluate,
  onClose,
  onUpdated,
  onError,
}: {
  directive: YouthUnionDirective | null;
  activeClubId: string;
  clubEvents: ClubEvent[];
  isYouthUnionScope: boolean;
  canManage: boolean;
  canEvaluate: boolean;
  onClose: () => void;
  onUpdated: (d: YouthUnionDirective, message: string) => void;
  onError: (msg: string) => void;
}) {
  const qc = useQueryClient();
  const [declineNote, setDeclineNote] = useState("");
  const [showDecline, setShowDecline] = useState(false);
  const [linkedEventId, setLinkedEventId] = useState("");
  const [reportSummary, setReportSummary] = useState("");
  const [reportUrl, setReportUrl] = useState("");
  const [evalClubId, setEvalClubId] = useState<string | null>(null);
  const [evalRating, setEvalRating] = useState<DirectiveEvaluationRating>("EXCELLENT");
  const [evalScore, setEvalScore] = useState("95");
  const [evalNote, setEvalNote] = useState("");

  const refresh = (d: YouthUnionDirective, msg: string) => {
    void qc.invalidateQueries({ queryKey: qk.directives() });
    void qc.invalidateQueries({ queryKey: qk.directivesReport() });
    onUpdated(d, msg);
  };

  const issueMut = useMutation({
    mutationFn: () => directivesApi.issueDirective(directive!.id),
    onSuccess: (d) => refresh(d, "Đã ban hành kế hoạch và thông báo tới các CLB."),
    onError: (e) => onError(describeError(e)),
  });

  const remindMut = useMutation({
    mutationFn: () => directivesApi.remindDirective(directive!.id),
    onSuccess: (d) => refresh(d, "Đã gửi thông báo nhắc hạn tới các CLB chưa nộp báo cáo."),
    onError: (e) => onError(describeError(e)),
  });

  const cancelMut = useMutation({
    mutationFn: () => directivesApi.cancelDirective(directive!.id, "BCH Đoàn thu hồi kế hoạch"),
    onSuccess: (d) => refresh(d, "Đã hủy kế hoạch và rút các phân công chưa nghiệm thu."),
    onError: (e) => onError(describeError(e)),
  });

  const respondMut = useMutation({
    mutationFn: (payload: { clubId: string; status: "ACCEPTED" | "DECLINED" | "IN_PROGRESS"; note?: string; eventId?: string }) =>
      directivesApi.respondDirectiveAssignment(directive!.id, payload.clubId, {
        status: payload.status,
        clubNote: payload.note || null,
        linkedEventId: payload.eventId || null,
      }),
    onSuccess: (d) => {
      setShowDecline(false);
      setDeclineNote("");
      refresh(d, "Đã gửi phản hồi tiếp nhận kế hoạch về Đoàn Thanh niên.");
    },
    onError: (e) => onError(describeError(e)),
  });

  const submitReportMut = useMutation({
    mutationFn: (clubId: string) =>
      directivesApi.submitDirectiveReport(directive!.id, clubId, {
        reportSummary: reportSummary.trim(),
        reportUrl: reportUrl.trim() || null,
        linkedEventId: linkedEventId || null,
      }),
    onSuccess: (d) => {
      setReportSummary("");
      setReportUrl("");
      refresh(d, "Đã nộp báo cáo hoàn thành kế hoạch lên BCH Đoàn.");
    },
    onError: (e) => onError(describeError(e)),
  });

  const evaluateMut = useMutation({
    mutationFn: (p: { clubId: string; approved: boolean }) =>
      directivesApi.evaluateDirectiveAssignment(directive!.id, p.clubId, {
        approved: p.approved,
        rating: p.approved ? evalRating : null,
        score: p.approved && evalScore ? Number(evalScore) : null,
        evaluationNote: evalNote.trim() || null,
      }),
    onSuccess: (d) => {
      setEvalClubId(null);
      setEvalNote("");
      refresh(d, "Đã cập nhật kết quả nghiệm thu cho CLB.");
    },
    onError: (e) => onError(describeError(e)),
  });

  if (!directive) return null;

  const myAssignment: DirectiveAssignment | undefined = !isYouthUnionScope
    ? directive.assignments.find((a) => a.clubId === activeClubId)
    : undefined;

  return (
    <ModalShell
      open={Boolean(directive)}
      onClose={onClose}
      title={`${directive.code} — ${directive.title}`}
      icon={<ClipboardCheck />}
    >
      <div className="space-y-4">
        {/* Metadata Summary */}
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone={directive.sourceType === "VNU_DIRECTIVE" ? "primary" : "neutral"}>
            {DIRECTIVE_SOURCE_LABELS[directive.sourceType]}
          </Badge>
          <Badge tone={directive.status === "COMPLETED" ? "success" : directive.status === "CANCELLED" ? "danger" : "primary"}>
            {DIRECTIVE_STATUS_LABELS[directive.status]}
          </Badge>
          {directive.externalRefNo && <Badge tone="neutral">Số CV: {directive.externalRefNo}</Badge>}
        </div>

        <div className="rounded-lg border border-border bg-muted/20 p-3 text-xs space-y-1">
          <p><strong>Phụ trách:</strong> {directive.ownerUserName}{directive.ownerDepartmentName ? ` · ${directive.ownerDepartmentName}` : ""}</p>
          <p><strong>Hạn hoàn thành:</strong> {formatDateTime(directive.dueAt)}</p>
          {directive.campaignEventTitle && <p><strong>Chiến dịch cha:</strong> {directive.campaignEventTitle}</p>}
          {directive.description && <p className="pt-1 text-muted-foreground">{directive.description}</p>}
        </div>

        {/* Youth Union Top-level Controls */}
        {isYouthUnionScope && canManage && directive.status !== "COMPLETED" && directive.status !== "CANCELLED" && (
          <div className="flex flex-wrap items-center gap-2">
            {directive.status === "DRAFT" && (
              <Button size="sm" disabled={issueMut.isPending} onClick={() => issueMut.mutate()}>
                <Send size={14} /> Ban hành ngay
              </Button>
            )}
            {(directive.status === "ISSUED" || directive.status === "IN_PROGRESS") && (
              <Button size="sm" variant="outline" disabled={remindMut.isPending} onClick={() => remindMut.mutate()}>
                <BellRing size={14} /> Nhắc hạn CLB
              </Button>
            )}
            <Button size="sm" variant="destructive" disabled={cancelMut.isPending} onClick={() => cancelMut.mutate()}>
              <XCircle size={14} /> Hủy kế hoạch
            </Button>
          </div>
        )}

        {/* Club Action Panel (when viewing as an assigned Club) */}
        {myAssignment && directive.status !== "CANCELLED" && myAssignment.status !== "EVALUATED" && myAssignment.status !== "WITHDRAWN" && (
          <section className="space-y-3 rounded-xl border border-primary/25 bg-primary/5 p-4" data-ui="club-directive-action-box">
            <div className="flex items-center justify-between gap-2">
              <h4 className="text-xs font-bold uppercase tracking-wider text-foreground">Thao tác của {myAssignment.clubCode}</h4>
              <Badge tone={assignTone(myAssignment.status)}>{ASSIGNMENT_STATUS_LABELS[myAssignment.status]}</Badge>
            </div>

            {myAssignment.status === "ASSIGNED" && (
              <div className="space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    size="sm"
                    disabled={respondMut.isPending}
                    onClick={() => respondMut.mutate({ clubId: myAssignment.clubId, status: "ACCEPTED" })}
                  >
                    <CheckCircle2 size={14} /> Tiếp nhận kế hoạch
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => setShowDecline((v) => !v)}>
                    Đề xuất điều chỉnh
                  </Button>
                </div>
                {showDecline && (
                  <div className="flex flex-wrap items-center gap-2">
                    <Input
                      value={declineNote}
                      maxLength={1000}
                      onChange={(e) => setDeclineNote(e.target.value)}
                      placeholder="Nhập lý do (tối thiểu 10 ký tự)..."
                      className="min-w-0 flex-1 bg-white"
                    />
                    <Button
                      size="sm"
                      variant="destructive"
                      disabled={declineNote.trim().length < 10 || respondMut.isPending}
                      onClick={() => respondMut.mutate({ clubId: myAssignment.clubId, status: "DECLINED", note: declineNote.trim() })}
                    >
                      Gửi đề xuất
                    </Button>
                  </div>
                )}
              </div>
            )}

            {(myAssignment.status === "ACCEPTED" || myAssignment.status === "IN_PROGRESS") && (
              <div className="space-y-3">
                <FormField label="Gắn sự kiện thực thi của CLB" optional>
                  <Select value={linkedEventId} onChange={(e) => setLinkedEventId(e.target.value)}>
                    <option value="">Chọn sự kiện liên kết...</option>
                    {clubEvents.filter((e) => e.status !== "CANCELLED").map((ev) => (
                      <option key={ev.id} value={ev.id}>{ev.title}</option>
                    ))}
                  </Select>
                </FormField>
                <FormField label="Báo cáo kết quả thực hiện" required>
                  <Textarea
                    rows={3}
                    maxLength={4000}
                    value={reportSummary}
                    onChange={(e) => setReportSummary(e.target.value)}
                    placeholder="Tóm tắt kết quả, số lượng tham gia, phối hợp với CLB khác và tổng kết gây quỹ..."
                  />
                </FormField>
                <FormField label="Link minh chứng / ảnh tổng kết" optional>
                  <Input
                    maxLength={500}
                    value={reportUrl}
                    onChange={(e) => setReportUrl(e.target.value)}
                    placeholder="https://drive.google.com/..."
                  />
                </FormField>
                <Button
                  size="sm"
                  disabled={!reportSummary.trim() || submitReportMut.isPending}
                  onClick={() => submitReportMut.mutate(myAssignment.clubId)}
                >
                  <Send size={14} /> Nộp báo cáo lên Đoàn
                </Button>
              </div>
            )}
          </section>
        )}

        {/* Per-Club Assignments & Evaluation List */}
        <section className="space-y-2">
          <h4 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
            Tiến độ từng CLB ({directive.assignments.length})
          </h4>
          <div className="divide-y divide-border rounded-xl border border-border bg-white">
            {directive.assignments.map((a) => {
              const evaluating = evalClubId === a.clubId;
              return (
                <div key={a.id} className="space-y-2 p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-bold text-foreground">{a.clubCode} — {a.clubName}</span>
                      <Badge tone={assignTone(a.status)}>{ASSIGNMENT_STATUS_LABELS[a.status]}</Badge>
                      {a.evaluationRating && (
                        <Badge tone="success">
                          {EVALUATION_RATING_LABELS[a.evaluationRating]}
                          {a.evaluationScore != null ? ` (${a.evaluationScore}đ)` : ""}
                        </Badge>
                      )}
                    </div>
                    {isYouthUnionScope && canEvaluate && a.status === "SUBMITTED" && (
                      <Button size="sm" variant="outline" onClick={() => setEvalClubId(evaluating ? null : a.clubId)}>
                        <Award size={14} /> {evaluating ? "Đóng" : "Nghiệm thu"}
                      </Button>
                    )}
                  </div>
                  {a.linkedEventTitle && (
                    <p className="text-xs text-muted-foreground">Sự kiện thực thi: <strong>{a.linkedEventTitle}</strong></p>
                  )}
                  {a.clubNote && <p className="text-xs text-muted-foreground">Ghi chú CLB: {a.clubNote}</p>}
                  {a.reportSummary && (
                    <p className="rounded-lg bg-muted/30 p-2 text-xs text-foreground">
                      <strong>Báo cáo CLB:</strong> {a.reportSummary}
                    </p>
                  )}
                  {a.evaluationNote && (
                    <p className="text-xs text-primary"><strong>Nhận xét Đoàn:</strong> {a.evaluationNote}</p>
                  )}

                  {evaluating && (
                    <div className="space-y-2 rounded-lg border border-primary/25 bg-primary/5 p-3">
                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                        <Select value={evalRating} onChange={(e) => setEvalRating(e.target.value as DirectiveEvaluationRating)}>
                          {Object.entries(EVALUATION_RATING_LABELS).map(([k, label]) => (
                            <option key={k} value={k}>{label}</option>
                          ))}
                        </Select>
                        <Input
                          type="number"
                          min={0}
                          max={100}
                          value={evalScore}
                          onChange={(e) => setEvalScore(e.target.value)}
                          placeholder="Điểm (0–100)"
                        />
                      </div>
                      <Input
                        value={evalNote}
                        maxLength={1000}
                        onChange={(e) => setEvalNote(e.target.value)}
                        placeholder="Nhận xét nghiệm thu hoặc nội dung yêu cầu CLB bổ sung..."
                        className="bg-white"
                      />
                      <div className="flex flex-wrap items-center gap-2">
                        <Button
                          size="sm"
                          disabled={evaluateMut.isPending}
                          onClick={() => evaluateMut.mutate({ clubId: a.clubId, approved: true })}
                        >
                          Xác nhận nghiệm thu
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={evalNote.trim().length < 10 || evaluateMut.isPending}
                          onClick={() => evaluateMut.mutate({ clubId: a.clubId, approved: false })}
                        >
                          Yêu cầu bổ sung
                        </Button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      </div>
    </ModalShell>
  );
}
