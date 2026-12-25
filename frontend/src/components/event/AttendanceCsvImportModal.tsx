"use client";

import { useMemo, useRef, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { AlertCircle, CheckCircle2, Download, FileSpreadsheet, Upload } from "lucide-react";
import { apiModel, type ImportAttendanceResponse } from "@/lib/api";
import { ModalShell } from "@/components/shared/Overlays";
import { describeError } from "@/components/shared/ListPage";
import { Badge, StatusBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { FormField, Select } from "@/components/ui/input";
import {
  buildAttendanceCsvTemplate,
  detectAttendanceCsvColumns,
  findUnrecognizedStatusRows,
  mapCsvRowsToAttendancePayload,
  parseCsvText,
  type CsvColumnMapping,
  type ParsedCsvTable,
} from "@/utils/event-attendance-csv";

export function AttendanceCsvImportModal({
  eventId,
  eventTitle,
  open,
  onClose,
  onImported,
  onError,
}: {
  eventId: string;
  eventTitle: string;
  open: boolean;
  onClose: () => void;
  onImported: (res: ImportAttendanceResponse) => void;
  onError: (msg: string) => void;
}) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [fileName, setFileName] = useState("");
  const [table, setTable] = useState<ParsedCsvTable>({ headers: [], rows: [] });
  const [mapping, setMapping] = useState<CsvColumnMapping>({
    studentCodeIdx: -1,
    emailIdx: -1,
    fullNameIdx: -1,
    statusIdx: -1,
  });
  const [autoRegisterMissing, setAutoRegisterMissing] = useState(true);
  const [result, setResult] = useState<ImportAttendanceResponse | null>(null);
  const [localError, setLocalError] = useState("");

  const payloadRows = useMemo(() => mapCsvRowsToAttendancePayload(table.rows, mapping), [table.rows, mapping]);

  const unrecognizedRows = useMemo(() => findUnrecognizedStatusRows(table.rows, mapping), [table.rows, mapping]);

  const importMutation = useMutation({
    mutationFn: () =>
      apiModel.importEventAttendance(eventId, {
        rows: payloadRows,
        autoRegisterMissing,
        reason: `Nhập CSV điểm danh (${fileName || "Google Forms"})`,
      }),
    onSuccess: (res) => {
      setResult(res);
      setLocalError("");
      onImported(res);
    },
    onError: (err) => {
      const msg = describeError(err);
      setLocalError(msg);
      onError(msg);
    },
  });

  const handleFileChange = async (file?: File | null) => {
    if (!file) return;
    setResult(null);
    setLocalError("");
    if (file.size > 5 * 1024 * 1024) {
      setLocalError("Tệp CSV vượt quá giới hạn 5 MB.");
      return;
    }
    const text = await file.text();
    const parsed = parseCsvText(text);
    if (!parsed.headers.length || !parsed.rows.length) {
      setLocalError("Không đọc được dữ liệu từ tệp CSV. Kiểm tra định dạng dòng tiêu đề và dữ liệu.");
      return;
    }
    setFileName(file.name);
    setTable(parsed);
    setMapping(detectAttendanceCsvColumns(parsed.headers));
  };

  const downloadTemplate = () => {
    const blob = new Blob([buildAttendanceCsvTemplate()], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "mau-diem-danh-vju.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  const resetAndClose = () => {
    setFileName("");
    setTable({ headers: [], rows: [] });
    setResult(null);
    setLocalError("");
    onClose();
  };

  return (
    <ModalShell
      open={open}
      onClose={resetAndClose}
      title="Nhập điểm danh từ file .CSV"
      icon={<FileSpreadsheet />}
      onSubmit={result ? resetAndClose : () => importMutation.mutate()}
      submitLabel={result ? "Đóng" : `Đồng bộ điểm danh (${payloadRows.length})`}
      submitLoading={importMutation.isPending}
      submitDisabled={!result && (payloadRows.length === 0 || unrecognizedRows.length > 0)}
    >
      <div className="space-y-3 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-muted/30 px-3 py-2">
          <span className="truncate font-semibold text-foreground" title={eventTitle}>{eventTitle}</span>
          <Button type="button" size="sm" variant="outline" className="h-7 px-2 text-[11px]" onClick={downloadTemplate}>
            <Download size={12} /> Tải file mẫu .CSV
          </Button>
        </div>

        <input
          ref={fileInputRef}
          type="file"
          accept=".csv,text/csv"
          className="hidden"
          onChange={(e) => {
            void handleFileChange(e.target.files?.[0]);
            e.target.value = "";
          }}
        />
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          className="flex w-full flex-col items-center justify-center gap-1.5 rounded-xl border border-dashed border-primary/40 bg-primary/4 px-4 py-5 text-center transition-colors hover:bg-primary/8"
        >
          <Upload size={18} className="text-primary" />
          <span className="font-semibold text-foreground">
            {fileName ? `Đã chọn: ${fileName} (${table.rows.length} dòng)` : "Chọn tệp .CSV từ Google Forms hoặc Excel"}
          </span>
          <span className="text-[11px] text-muted-foreground">Hỗ trợ file Excel/CSV tiếng Việt, tự nhận diện cột MSSV, Email, Họ tên, Trạng thái</span>
        </button>

        {localError && (
          <div role="alert" className="flex items-start gap-2 rounded-lg bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
            <AlertCircle size={14} className="mt-0.5 shrink-0" />
            <span>{localError}</span>
          </div>
        )}

        {table.headers.length > 0 && (
          <>
            <div className="grid grid-cols-2 gap-2.5">
              <FormField label="Cột MSSV" hideIndicator>
                <Select
                  value={String(mapping.studentCodeIdx)}
                  onChange={(e) => setMapping((m) => ({ ...m, studentCodeIdx: Number(e.target.value) }))}
                  className="h-8 text-xs"
                >
                  <option value="-1">— Không dùng —</option>
                  {table.headers.map((h, i) => <option key={`${h}-${i}`} value={i}>{h}</option>)}
                </Select>
              </FormField>
              <FormField label="Cột Email" hideIndicator>
                <Select
                  value={String(mapping.emailIdx)}
                  onChange={(e) => setMapping((m) => ({ ...m, emailIdx: Number(e.target.value) }))}
                  className="h-8 text-xs"
                >
                  <option value="-1">— Không dùng —</option>
                  {table.headers.map((h, i) => <option key={`${h}-${i}`} value={i}>{h}</option>)}
                </Select>
              </FormField>
              <FormField label="Cột Họ tên" hideIndicator>
                <Select
                  value={String(mapping.fullNameIdx)}
                  onChange={(e) => setMapping((m) => ({ ...m, fullNameIdx: Number(e.target.value) }))}
                  className="h-8 text-xs"
                >
                  <option value="-1">— Không dùng —</option>
                  {table.headers.map((h, i) => <option key={`${h}-${i}`} value={i}>{h}</option>)}
                </Select>
              </FormField>
              <FormField label="Cột Trạng thái" hideIndicator>
                <Select
                  value={String(mapping.statusIdx)}
                  onChange={(e) => setMapping((m) => ({ ...m, statusIdx: Number(e.target.value) }))}
                  className="h-8 text-xs"
                >
                  <option value="-1">Mặc định: Có mặt (PRESENT)</option>
                  {table.headers.map((h, i) => <option key={`${h}-${i}`} value={i}>{h}</option>)}
                </Select>
              </FormField>
            </div>

            <label className="flex items-center gap-2 rounded-lg border border-border bg-white px-3 py-2 text-xs text-foreground">
              <input
                type="checkbox"
                checked={autoRegisterMissing}
                onChange={(e) => setAutoRegisterMissing(e.target.checked)}
                className="size-3.5 accent-primary"
              />
              <span>Tự động ghi danh bổ sung nếu sinh viên chưa đăng ký trước trên hệ thống</span>
            </label>

            {unrecognizedRows.length > 0 && !result && (
              <div role="alert" className="space-y-1 rounded-lg bg-rose-50 px-3 py-2 text-xs text-rose-700">
                <p className="font-semibold">Có trạng thái điểm danh không nhận diện được</p>
                <p>Sửa lại trong tệp (Có mặt, Đi muộn, Có phép hoặc Vắng) rồi chọn lại tệp, hoặc chọn đúng cột Trạng thái.</p>
                <ul className="max-h-28 overflow-y-auto">
                  {unrecognizedRows.map((row, i) => (
                    <li key={i}><b>{row.identifier}</b>: “{row.value}”</li>
                  ))}
                </ul>
              </div>
            )}

            {payloadRows.length > 0 && !result && (
              <div className="max-h-40 overflow-auto rounded-lg border border-border">
                <table className="w-full text-left text-[11px]">
                  <thead className="sticky top-0 bg-muted/60 text-muted-foreground">
                    <tr>
                      <th className="px-2.5 py-1.5">MSSV</th>
                      <th className="px-2.5 py-1.5">Email</th>
                      <th className="px-2.5 py-1.5">Trạng thái</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/60 bg-white">
                    {payloadRows.slice(0, 8).map((r, idx) => (
                      <tr key={idx}>
                        <td className="px-2.5 py-1 font-mono">{r.studentCode || "—"}</td>
                        <td className="max-w-[160px] truncate px-2.5 py-1">{r.email || "—"}</td>
                        <td className="px-2.5 py-1"><StatusBadge status={r.status ?? "PRESENT"} /></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </>
        )}

        {result && (
          <div className="space-y-2 rounded-xl border border-primary/25 bg-primary/5 p-3">
            <div className="flex flex-wrap items-center gap-1.5 font-semibold text-foreground">
              <CheckCircle2 size={15} className="text-primary" />
              <span>Hoàn tất đồng bộ {result.totalRows} dòng:</span>
              <Badge tone="primary" dot={false}>Mới: {result.importedCount}</Badge>
              <Badge tone="neutral" dot={false}>Cập nhật: {result.updatedCount}</Badge>
              {result.createdRegistrationsCount > 0 && (
                <Badge tone="neutral" dot={false}>Tự ghi danh: {result.createdRegistrationsCount}</Badge>
              )}
              {result.skippedCount > 0 && <Badge tone="danger" dot={false}>Bỏ qua: {result.skippedCount}</Badge>}
            </div>
            {result.errors.length > 0 && (
              <ul className="max-h-28 space-y-1 overflow-y-auto rounded-lg border border-rose-200 bg-white p-2 text-[11px] text-rose-700">
                {result.errors.slice(0, 20).map((err, i) => (
                  <li key={i}>
                    <b>Dòng {err.rowNumber}</b> ({err.identifier}): {err.reason}
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </div>
    </ModalShell>
  );
}
