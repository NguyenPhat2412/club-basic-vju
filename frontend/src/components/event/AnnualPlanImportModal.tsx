"use client";

import { useMemo, useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { CheckCircle2, FileSpreadsheet, Upload } from "lucide-react";
import { apiModel } from "@/lib/api";
import { qk } from "@/lib/api/query-keys";
import { ModalShell } from "@/components/shared/Overlays";
import { describeError } from "@/components/shared/ListPage";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { FormField, Input, Select, Textarea } from "@/components/ui/input";
import { parseAnnualPlanCsv } from "@/utils/annual-plan-csv";
import type { EventPlanCategory, ImportAnnualPlanResponse } from "@/types/event/event.types";

const formatVnd = (n: number) => `${n.toLocaleString("vi-VN")} đ`;

export function AnnualPlanImportModal({
  open,
  defaultAcademicYear,
  defaultCategory,
  fallbackClubCode,
  onClose,
  onImported,
  onError,
}: {
  open: boolean;
  defaultAcademicYear: string;
  defaultCategory: EventPlanCategory;
  fallbackClubCode?: string;
  onClose: () => void;
  onImported: (res: ImportAnnualPlanResponse) => void;
  onError: (msg: string) => void;
}) {
  const [academicYear, setAcademicYear] = useState(defaultAcademicYear);
  const [planCategory, setPlanCategory] = useState<EventPlanCategory>(defaultCategory);
  const [rawText, setRawText] = useState("");
  const [preview, setPreview] = useState<ImportAnnualPlanResponse | null>(null);

  const clubsQuery = useQuery({
    queryKey: qk.publicClubs("annual-plan-import"),
    queryFn: () => apiModel.publicClubs("", "", 0, 100),
    enabled: open,
    staleTime: 60_000,
  });
  const clubs = clubsQuery.data?.items;
  const parsedItems = useMemo(
    () =>
      clubs
        ? parseAnnualPlanCsv(rawText, planCategory, new Set(clubs.map((c) => c.code.toUpperCase())), fallbackClubCode)
        : [],
    [rawText, planCategory, clubs, fallbackClubCode],
  );
  const yearMatch = /^(\d{4})-(\d{4})$/.exec(academicYear.trim());
  const yearInvalid = !yearMatch || Number(yearMatch[2]) !== Number(yearMatch[1]) + 1;
  const tooManyRows = parsedItems.length > 500;

  const dryRunMutation = useMutation({
    mutationFn: () =>
      apiModel.importAnnualPlan({
        academicYear: academicYear.trim(),
        dryRun: true,
        items: parsedItems,
      }),
    onSuccess: (res) => setPreview(res),
    onError: (e) => onError(describeError(e)),
  });

  const commitMutation = useMutation({
    mutationFn: () =>
      apiModel.importAnnualPlan({
        academicYear: academicYear.trim(),
        dryRun: false,
        items: parsedItems,
      }),
    onSuccess: (res) => {
      setPreview(null);
      setRawText("");
      onImported(res);
      onClose();
    },
    onError: (e) => onError(describeError(e)),
  });

  const handleFile = async (file?: File | null) => {
    if (!file) return;
    const text = await file.text();
    setRawText(text);
    setPreview(null);
  };

  if (!open) return null;

  return (
    <ModalShell
      open
      onClose={onClose}
      title="Nhập Kế hoạch năm học từ CSV / Google Sheets"
      icon={<FileSpreadsheet />}
      onSubmit={() => commitMutation.mutate()}
      submitLabel={
        preview
          ? `Xác nhận nhập ${preview.createdCount} hoạt động`
          : `Nhập ${parsedItems.length} hoạt động`
      }
      submitLoading={commitMutation.isPending}
      submitDisabled={yearInvalid || tooManyRows || parsedItems.length === 0 || dryRunMutation.isPending}
    >
      {clubsQuery.isError && (
        <div role="alert" className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
          Chưa tải được danh sách câu lạc bộ nên chưa thể nhập kế hoạch.
          <Button size="sm" variant="outline" onClick={() => void clubsQuery.refetch()}>Thử lại</Button>
        </div>
      )}
      {tooManyRows && (
        <div role="alert" className="rounded-lg bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
          Mỗi lần nhập hỗ trợ tối đa 500 dòng (hiện tại: {parsedItems.length} dòng). Vui lòng chia nhỏ tệp CSV.
        </div>
      )}
      <div className="grid gap-3 sm:grid-cols-2">
        <FormField
          label="Năm học"
          required
          error={yearInvalid ? "Năm học phải có dạng YYYY-YYYY liên tiếp (ví dụ: 2026-2027)." : undefined}
        >
          <Input
            value={academicYear}
            maxLength={16}
            onChange={(e) => {
              setAcademicYear(e.target.value);
              setPreview(null);
            }}
            placeholder="2026-2027"
          />
        </FormField>
        <FormField label="Mẫu bảng dữ liệu" required>
          <Select
            value={planCategory}
            onChange={(e) => {
              setPlanCategory(e.target.value as EventPlanCategory);
              setPreview(null);
            }}
          >
            <option value="GENERAL">Tab 1: Hoạt động chung (13 cột)</option>
            <option value="RECURRING_INTERNAL">Tab 2: Hoạt động thường kỳ nội bộ (11 cột)</option>
          </Select>
        </FormField>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-dashed border-border bg-secondary/35 p-3 text-xs">
        <div className="space-y-0.5">
          <p className="font-semibold text-foreground">Tải tệp CSV xuất từ Google Sheets hoặc dán trực tiếp bên dưới</p>
          <p className="text-[11px] text-muted-foreground">
            Tự động kế thừa cột ĐẠI DIỆN bị gộp ô, chuẩn hóa tên ĐTN/CLB, tách đối tác ngoài VJU và chống trùng lặp.
          </p>
        </div>
        <label className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border border-border bg-card px-3 text-xs font-semibold text-foreground hover:bg-secondary">
          <Upload size={13} />
          <span>Chọn file CSV</span>
          <input
            type="file"
            accept=".csv,.tsv,.txt,text/csv,text/tab-separated-values"
            className="hidden"
            onChange={(e) => void handleFile(e.target.files?.[0])}
          />
        </label>
      </div>

      <FormField label={`Dữ liệu CSV / TSV (${parsedItems.length} dòng hợp lệ đã đọc)`}>
        <Textarea
          rows={6}
          value={rawText}
          onChange={(e) => {
            setRawText(e.target.value);
            setPreview(null);
          }}
          placeholder="Dán nội dung copy từ Google Sheets (hoặc tải file .csv ở trên)…"
        />
      </FormField>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs text-muted-foreground">
          {parsedItems.length > 0
            ? `Nhận diện ${parsedItems.length} hoạt động · Tổng kinh phí đọc được: ${formatVnd(
                parsedItems.reduce((s, x) => s + (x.requestedBudgetVnd ?? 0), 0),
              )}`
            : "Chưa có dòng hoạt động nào được nhận diện."}
        </span>
        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={yearInvalid || tooManyRows || parsedItems.length === 0 || dryRunMutation.isPending}
          onClick={() => dryRunMutation.mutate()}
        >
          <CheckCircle2 size={13} />
          {dryRunMutation.isPending ? "Đang kiểm tra…" : "Kiểm tra trước (Dry-run)"}
        </Button>
      </div>

      {preview && (
        <div className="space-y-2 rounded-xl border border-border bg-secondary/30 p-3 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone="success">Sẽ thêm: {preview.createdCount}</Badge>
            <Badge tone="neutral">Bỏ qua trùng: {preview.skippedDuplicateCount}</Badge>
            {preview.failedCount > 0 && <Badge tone="danger">Lỗi: {preview.failedCount}</Badge>}
            <span className="ml-auto font-semibold text-primary">
              Tổng kinh phí: {formatVnd(preview.totalRequestedBudgetVnd)}
            </span>
          </div>
          <div className="max-h-44 overflow-y-auto rounded-lg border border-border bg-card">
            <table className="w-full text-left text-[11px]">
              <thead className="sticky top-0 bg-secondary/70 text-muted-foreground">
                <tr>
                  <th className="px-2 py-1.5">#</th>
                  <th className="px-2 py-1.5">Đơn vị</th>
                  <th className="px-2 py-1.5">Hoạt động</th>
                  <th className="px-2 py-1.5">Kết quả</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60">
                {preview.results.slice(0, 60).map((r) => (
                  <tr key={`${r.rowIndex}-${r.title}`}>
                    <td className="px-2 py-1 text-muted-foreground">{r.rowIndex}</td>
                    <td className="px-2 py-1 font-semibold">{r.clubCode}</td>
                    <td className="max-w-[220px] truncate px-2 py-1">{r.title}</td>
                    <td className="px-2 py-1 text-muted-foreground">{r.message}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </ModalShell>
  );
}
