"use client";

import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { TaskAssigneeCandidate } from "@/forms/task/task-form";

export type TaskCandidatePageState = {
  hasMore: boolean;
  loading: boolean;
  error?: string;
  onLoadMore: () => void;
};

export function TaskAssigneePicker({
  candidates,
  value,
  onChange,
  membersPage,
  ctvPage,
}: {
  candidates: TaskAssigneeCandidate[];
  value: string;
  onChange: (userId: string) => void;
  membersPage: TaskCandidatePageState;
  ctvPage?: TaskCandidatePageState;
}) {
  const [search, setSearch] = useState("");
  const filtered = candidates.filter((candidate) =>
    `${candidate.label} ${candidate.searchText}`.toLocaleLowerCase("vi").includes(search.trim().toLocaleLowerCase("vi")),
  );
  const selectedIsLoaded = candidates.some((candidate) => candidate.userId === value);

  return (
    <div className="space-y-2">
      <Input
        type="search"
        value={search}
        onChange={(event) => setSearch(event.target.value)}
        placeholder="Tìm tên, mã sinh viên hoặc email…"
        aria-label="Tìm ứng viên nhận việc"
      />
      {value && !selectedIsLoaded && (
        <p className="rounded-md border border-border bg-muted/40 px-2.5 py-2 text-xs text-muted-foreground">
          Người đang được giao không còn trong danh sách ứng viên hiện tại.
        </p>
      )}
      <div className="max-h-48 space-y-1 overflow-y-auto rounded-lg border border-border p-1.5" role="listbox" aria-label="Ứng viên nhận việc">
        {filtered.map((candidate) => (
          <button
            key={candidate.userId}
            type="button"
            role="option"
            aria-selected={value === candidate.userId}
            onClick={() => onChange(candidate.userId)}
            className={`flex w-full items-center justify-between gap-2 rounded-md px-2.5 py-2 text-left text-xs transition-colors ${
              value === candidate.userId ? "bg-primary/10 text-foreground" : "hover:bg-muted"
            }`}
          >
            <span className="truncate">{candidate.label}</span>
            <Badge tone={candidate.participation === "MEMBER" ? "primary" : "pending"} dot={false}>
              {candidate.participation === "MEMBER" ? "Member" : "CTV sự kiện"}
            </Badge>
          </button>
        ))}
        {!filtered.length && (
          <p className="px-2.5 py-3 text-center text-xs text-muted-foreground">
            {membersPage.loading || ctvPage?.loading
              ? "Đang tải danh sách ứng viên…"
              : candidates.length
                ? "Không tìm thấy ứng viên đã tải."
                : "Chưa có ứng viên phù hợp."}
          </p>
        )}
      </div>
      <div className="flex flex-wrap gap-2">
        {(membersPage.hasMore || membersPage.error) && (
          <Button type="button" size="sm" variant="outline" disabled={membersPage.loading} onClick={membersPage.onLoadMore}>
            {membersPage.loading ? "Đang tải…" : membersPage.error ? "Thử tải lại thành viên" : "Tải thêm thành viên"}
          </Button>
        )}
        {(ctvPage?.hasMore || ctvPage?.error) && ctvPage && (
          <Button type="button" size="sm" variant="outline" disabled={ctvPage.loading} onClick={ctvPage.onLoadMore}>
            {ctvPage.loading ? "Đang tải…" : ctvPage.error ? "Thử tải lại CTV" : "Tải thêm CTV"}
          </Button>
        )}
      </div>
      {membersPage.error && <p role="alert" className="text-xs text-destructive">{membersPage.error}</p>}
      {ctvPage?.error && <p role="alert" className="text-xs text-destructive">{ctvPage.error}</p>}
    </div>
  );
}
