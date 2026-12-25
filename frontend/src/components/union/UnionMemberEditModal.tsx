"use client";

import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { BookUser } from "lucide-react";
import { apiModel } from "@/lib/api";
import { describeError } from "@/components/shared/ListPage";
import { ModalShell } from "@/components/shared/Overlays";
import { Notice } from "@/components/shared/States";
import { FormField, Input, Select } from "@/components/ui/input";
import { UNION_BOOK_LABELS } from "@/forms/club/union-member-csv";
import type { UnionMember } from "@/types/union/union-member.types";

export function UnionMemberEditModal({
  member,
  cohorts,
  branches,
  onClose,
  onSaved,
}: {
  member: UnionMember | null;
  cohorts: string[];
  branches: string[];
  onClose: () => void;
  onSaved: (name: string) => void;
}) {
  const [draft, setDraft] = useState({
    studentCode: member?.studentCode ?? "",
    fullName: member?.fullName ?? "",
    cohort: member?.cohort ?? "",
    branch: member?.branch ?? "",
    bookStatus: member?.bookStatus ?? "NOT_SUBMITTED",
  });
  const set = (patch: Partial<typeof draft>) => setDraft((d) => ({ ...d, ...patch }));

  const save = useMutation({
    mutationFn: async () => {
      const res = await apiModel.saveUnionMembers([draft]);
      if (res.errors.length) throw new Error(res.errors[0].message);
    },
    onSuccess: () => onSaved(draft.fullName.trim()),
  });

  return (
    <ModalShell
      open
      onClose={onClose}
      title={member ? "Sửa thông tin đoàn viên" : "Thêm đoàn viên"}
      icon={<BookUser />}
      onSubmit={() => save.mutate()}
      submitLoading={save.isPending}
      submitDisabled={[draft.studentCode, draft.fullName, draft.cohort, draft.branch].some((v) => !v.trim())}
    >
      {save.isError && <Notice tone="error">{describeError(save.error)}</Notice>}
      <FormField label="MSSV" required>
        <Input maxLength={50} value={draft.studentCode} disabled={Boolean(member)} onChange={(e) => set({ studentCode: e.target.value })} />
      </FormField>
      <FormField label="Họ tên" required>
        <Input maxLength={200} value={draft.fullName} onChange={(e) => set({ fullName: e.target.value })} />
      </FormField>
      <FormField label="Khóa" required>
        <Input maxLength={30} list="union-cohorts" value={draft.cohort} onChange={(e) => set({ cohort: e.target.value })} />
      </FormField>
      <FormField label="Chi đoàn" required>
        <Input maxLength={120} list="union-branches" value={draft.branch} onChange={(e) => set({ branch: e.target.value })} />
      </FormField>
      <FormField label="Tình trạng sổ" required>
        <Select value={draft.bookStatus} onChange={(e) => set({ bookStatus: e.target.value as typeof draft.bookStatus })}>
          {Object.entries(UNION_BOOK_LABELS).map(([value, label]) => (
            <option key={value} value={value}>{label}</option>
          ))}
        </Select>
      </FormField>
      <datalist id="union-cohorts">{cohorts.map((c) => <option key={c} value={c} />)}</datalist>
      <datalist id="union-branches">{branches.map((b) => <option key={b} value={b} />)}</datalist>
    </ModalShell>
  );
}
