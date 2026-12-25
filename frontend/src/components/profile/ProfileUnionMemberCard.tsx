"use client";

import { useQuery } from "@tanstack/react-query";
import { apiModel } from "@/lib/api";
import { qk } from "@/lib/api/query-keys";
import { DetailList } from "@/components/shared/Overlays";
import { UNION_BOOK_LABELS } from "@/forms/club/union-member-csv";

/** Shown only to students who are in the Youth Union member book. */
export function ProfileUnionMemberCard() {
  const { data } = useQuery({ queryKey: qk.myUnionMember(), queryFn: apiModel.myUnionMember });
  if (!data) return null;
  return (
    <section className="rounded-xl border border-border/60 bg-card p-4 shadow-2xs">
      <h2 className="mb-2 text-sm font-bold text-foreground">Sổ Đoàn viên</h2>
      <DetailList
        rows={[
          ["Khóa", <span key="c" data-no-i18n="true">{data.cohort}</span>],
          ["Chi đoàn", <span key="b" data-no-i18n="true">{data.branch}</span>],
          ["Tình trạng sổ", UNION_BOOK_LABELS[data.bookStatus]],
        ]}
      />
    </section>
  );
}
