"use client";

import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { FilePlus2 } from "lucide-react";
import { directivesApi } from "@/api/directive/directives.api";
import { describeError } from "@/components/shared/ListPage";
import { ModalShell } from "@/components/shared/Overlays";
import { FormField, Input, Select, Textarea } from "@/components/ui/input";
import { deriveAcademicTerm } from "@/utils/export/training-points-report";
import type { Club, ClubEvent, Department } from "@/lib/api";
import { isYouthUnion } from "@/lib/club/youth-union";
import type { YouthUnionDirective } from "@/types/directive/directive.types";

type Draft = {
  title: string;
  description: string;
  sourceType: "VJU_ANNUAL" | "VNU_DIRECTIVE";
  externalRefNo: string;
  ownerDepartmentId: string;
  campaignEventId: string;
  academicTerm: string;
  dueDate: string;
  targetClubIds: string[];
  issueImmediately: boolean;
};

const defaultDueDate = () => {
  const d = new Date(Date.now() + 7 * 86_400_000);
  return d.toISOString().slice(0, 10);
};

const EMPTY = (): Draft => ({
  title: "",
  description: "",
  sourceType: "VJU_ANNUAL",
  externalRefNo: "",
  ownerDepartmentId: "",
  campaignEventId: "",
  academicTerm: deriveAcademicTerm(),
  dueDate: defaultDueDate(),
  targetClubIds: [],
  issueImmediately: true,
});

export function DirectiveEditorDrawer({
  open,
  clubs,
  departments,
  canIssue,
  campaignEvents,
  onClose,
  onSaved,
  onError,
}: {
  open: boolean;
  clubs: Club[];
  departments: Department[];
  /** False for officers who may only prepare drafts for the Standing Committee to issue. */
  canIssue: boolean;
  campaignEvents: ClubEvent[];
  onClose: () => void;
  onSaved: (directive: YouthUnionDirective) => void;
  onError: (msg: string) => void;
}) {
  const [draft, setDraft] = useState<Draft>(EMPTY);
  const [errors, setErrors] = useState<Partial<Record<keyof Draft, string>>>({});
  const issueNow = canIssue && draft.issueImmediately;
  const targetableClubs = clubs.filter((c) => c.status === "ACTIVE" && !isYouthUnion(c));

  const createMutation = useMutation({
    mutationFn: () =>
      directivesApi.createDirective({
        title: draft.title.trim(),
        description: draft.description.trim() || null,
        sourceType: draft.sourceType,
        externalRefNo: draft.sourceType === "VNU_DIRECTIVE" ? draft.externalRefNo.trim() || null : null,
        ownerDepartmentId: draft.ownerDepartmentId || null,
        campaignEventId: draft.campaignEventId || null,
        academicTerm: draft.academicTerm.trim() || null,
        dueAt: new Date(`${draft.dueDate}T23:59:00`).toISOString(),
        targetClubIds: draft.targetClubIds,
        issueImmediately: issueNow,
      }),
    onSuccess: (created) => {
      setDraft(EMPTY());
      setErrors({});
      onSaved(created);
    },
    onError: (err) => onError(describeError(err)),
  });

  const toggleClub = (clubId: string) => {
    setDraft((prev) => ({
      ...prev,
      targetClubIds: prev.targetClubIds.includes(clubId)
        ? prev.targetClubIds.filter((id) => id !== clubId)
        : [...prev.targetClubIds, clubId],
    }));
  };

  const handleSubmit = () => {
    const next: Partial<Record<keyof Draft, string>> = {};
    if (!draft.title.trim()) next.title = "Nhập tên kế hoạch chỉ đạo.";
    if (!draft.dueDate) next.dueDate = "Chọn hạn hoàn thành.";
    if (issueNow && draft.targetClubIds.length === 0) {
      next.targetClubIds = "Chọn ít nhất 1 CLB phụ trách để ban hành.";
    }
    setErrors(next);
    if (Object.keys(next).length > 0) return;
    createMutation.mutate();
  };

  const handleClose = () => {
    setDraft(EMPTY());
    setErrors({});
    onClose();
  };

  return (
    <ModalShell
      open={open}
      onClose={handleClose}
      title="Lập kế hoạch chỉ đạo"
      icon={<FilePlus2 />}
      onSubmit={handleSubmit}
      submitLabel={issueNow ? "Ban hành & Giao CLB" : "Lưu bản nháp"}
      submitLoading={createMutation.isPending}
    >
      <FormField label="Tên kế hoạch" required error={errors.title} counter={{ value: draft.title, max: 200 }}>
        <Input
          maxLength={200}
          value={draft.title}
          onChange={(e) => setDraft((d) => ({ ...d, title: e.target.value }))}
          placeholder="VD: Triển khai chuỗi gây quỹ Mùa Đông Ấm 2026"
        />
      </FormField>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <FormField label="Nguồn chỉ đạo" required>
          <Select
            value={draft.sourceType}
            onChange={(e) => setDraft((d) => ({ ...d, sourceType: e.target.value as "VJU_ANNUAL" | "VNU_DIRECTIVE" }))}
          >
            <option value="VJU_ANNUAL">Thường niên Đoàn VJU</option>
            <option value="VNU_DIRECTIVE">Đoàn – Hội VNU triển khai</option>
          </Select>
        </FormField>
        <FormField label="Hạn hoàn thành" required error={errors.dueDate}>
          <Input
            type="date"
            value={draft.dueDate}
            onChange={(e) => setDraft((d) => ({ ...d, dueDate: e.target.value }))}
          />
        </FormField>
      </div>

      {draft.sourceType === "VNU_DIRECTIVE" && (
        <FormField label="Số công văn Đoàn – Hội VNU" optional>
          <Input
            maxLength={64}
            value={draft.externalRefNo}
            onChange={(e) => setDraft((d) => ({ ...d, externalRefNo: e.target.value }))}
            placeholder="VD: 128-CV/ĐTN-VNU"
          />
        </FormField>
      )}

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <FormField label="Ban phụ trách mảng (Đoàn)" optional>
          <Select
            value={draft.ownerDepartmentId}
            onChange={(e) => setDraft((d) => ({ ...d, ownerDepartmentId: e.target.value }))}
          >
            <option value="">Ban Chấp hành chung</option>
            {departments.map((dep) => (
              <option key={dep.id} value={dep.id}>{dep.name}</option>
            ))}
          </Select>
        </FormField>
        <FormField label="Học kỳ" optional>
          <Input
            maxLength={16}
            value={draft.academicTerm}
            onChange={(e) => setDraft((d) => ({ ...d, academicTerm: e.target.value }))}
            placeholder="2026-1"
          />
        </FormField>
      </div>

      <FormField label="Gắn chiến dịch cha" optional>
        <Select
          value={draft.campaignEventId}
          onChange={(e) => setDraft((d) => ({ ...d, campaignEventId: e.target.value }))}
        >
          <option value="">Không gắn chiến dịch cha</option>
          {campaignEvents.map((ev) => (
            <option key={ev.id} value={ev.id}>{ev.title}</option>
          ))}
        </Select>
      </FormField>

      <FormField label="Nội dung chỉ đạo & yêu cầu" optional>
        <Textarea
          rows={3}
          maxLength={5000}
          value={draft.description}
          onChange={(e) => setDraft((d) => ({ ...d, description: e.target.value }))}
          placeholder="Mục tiêu, mốc thời gian, yêu cầu phối hợp liên CLB..."
        />
      </FormField>

      <FormField label={`Phân giao CLB phụ trách (${draft.targetClubIds.length})`} required error={errors.targetClubIds}>
        <div className="grid max-h-44 grid-cols-2 gap-2 overflow-y-auto rounded-lg border border-border bg-muted/20 p-3">
          {targetableClubs.map((club) => {
            const checked = draft.targetClubIds.includes(club.id);
            return (
              <label
                key={club.id}
                className="flex cursor-pointer items-center gap-2 rounded-lg border border-transparent px-2 py-1 text-xs hover:bg-white"
              >
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() => toggleClub(club.id)}
                  className="size-4 rounded border-border accent-primary"
                />
                <span className="truncate font-medium text-foreground">{club.code}</span>
                <span className="truncate text-muted-foreground">{club.name}</span>
              </label>
            );
          })}
        </div>
      </FormField>

      {!canIssue && (
        <p className="rounded-lg border border-border bg-muted/30 px-3 py-2 text-xs text-muted-foreground">
          Kế hoạch được lưu thành bản nháp. Thường trực BCH Đoàn sẽ ban hành và giao cho các CLB.
        </p>
      )}
      {canIssue && <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-border bg-muted/30 px-3 py-2 text-xs text-foreground">
        <input
          type="checkbox"
          checked={draft.issueImmediately}
          onChange={(e) => setDraft((d) => ({ ...d, issueImmediately: e.target.checked }))}
          className="size-4 rounded border-border accent-primary"
        />
        <span className="font-medium">Ban hành ngay & gửi thông báo tới các CLB đã chọn</span>
      </label>}
    </ModalShell>
  );
}
