"use client";

import { useMemo, useRef, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { CheckCircle2, Download, FileSpreadsheet, Upload } from "lucide-react";
import { apiModel } from "@/lib/api";
import { describeError } from "@/components/shared/ListPage";
import { ModalShell } from "@/components/shared/Overlays";
import { Notice } from "@/components/shared/States";
import { Button } from "@/components/ui/button";
import { FormField, Textarea } from "@/components/ui/input";
import { MEMBER_IMPORT_MAX_ROWS, MEMBER_IMPORT_SAMPLE_CSV, parseMembersImportCsv } from "@/forms/club/member-import-csv";

type ImportResult = {
  totalRows: number;
  importedCount: number;
  skippedCount: number;
  departmentAssignedCount: number;
  errors: { rowNumber: number; identifier: string; code: string; message: string }[];
};

export function ClubMembersImportModal({
  clubId,
  open,
  onClose,
  onImported,
}: {
  clubId: string;
  open: boolean;
  onClose: () => void;
  onImported: (result: ImportResult) => void;
}) {
  const [rawText, setRawText] = useState("");
  const [assignDept, setAssignDept] = useState(true);
  const [result, setResult] = useState<ImportResult | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const allRows = useMemo(() => parseMembersImportCsv(rawText), [rawText]);
  const parsedRows = allRows.slice(0, MEMBER_IMPORT_MAX_ROWS);
  const firstSkipped = allRows[MEMBER_IMPORT_MAX_ROWS];

  const importMutation = useMutation({
    mutationFn: () =>
      apiModel.importClubMembers(clubId, {
        rows: parsedRows.map(({ email, studentCode, departmentName }) => ({ email, studentCode, departmentName })),
        assignDepartmentIfMatched: assignDept,
      }),
    onSuccess: (res) => {
      setResult(res);
      onImported(res);
    },
  });

  const handleClose = () => {
    setRawText("");
    setResult(null);
    importMutation.reset();
    onClose();
  };

  const handleFileChange = async (file: File | null) => {
    if (!file) return;
    const text = await file.text();
    setRawText(text);
    setResult(null);
  };

  const downloadSample = () => {
    const blob = new Blob([MEMBER_IMPORT_SAMPLE_CSV], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "mau-nhap-thanh-vien-clb.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <ModalShell
      open={open}
      onClose={handleClose}
      title="Nhập hàng loạt thành viên từ CSV"
      icon={<FileSpreadsheet />}
      size="lg"
      onSubmit={result ? undefined : () => importMutation.mutate()}
      submitLabel={result ? undefined : `Nhập ${parsedRows.length} thành viên`}
      submitLoading={importMutation.isPending}
      submitDisabled={parsedRows.length === 0}
    >
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-secondary/40 px-3.5 py-2.5 text-xs">
        <p className="text-muted-foreground">
          Tải file <b>.csv</b> hoặc dán danh sách cột <code className="font-mono">email, studentCode, departmentName</code> (tối đa 500 dòng).
        </p>
        <div className="flex flex-wrap items-center gap-1.5">
          <Button type="button" variant="outline" size="sm" onClick={downloadSample}>
            <Download size={13} /> Tải file mẫu
          </Button>
          <Button type="button" variant="outline" size="sm" onClick={() => fileRef.current?.click()}>
            <Upload size={13} /> Chọn file CSV
          </Button>
          <input
            ref={fileRef}
            type="file"
            accept=".csv,.tsv,.txt,text/csv,text/plain"
            className="hidden"
            onChange={(e) => {
              void handleFileChange(e.target.files?.[0] ?? null);
              e.target.value = "";
            }}
          />
        </div>
      </div>

      {importMutation.isError && <Notice tone="error">{describeError(importMutation.error)}</Notice>}

      {firstSkipped && (
        <p role="alert" className="rounded-xl border border-primary/40 bg-rose-50/80 p-3 text-xs font-semibold text-primary">
          {`Danh sách có ${allRows.length} thành viên nhưng mỗi lần chỉ nhập được ${MEMBER_IMPORT_MAX_ROWS}. ${allRows.length - MEMBER_IMPORT_MAX_ROWS} thành viên từ dòng ${firstSkipped.line} trở đi ${result ? "chưa được nhập" : "sẽ không được nhập"}, hãy tách ra nhập ở lần sau.`}
        </p>
      )}

      {result ? (
        <div className="space-y-3">
          <div className="flex items-start gap-2.5 rounded-xl border border-primary/25 bg-accent/60 p-3.5 text-xs">
            <CheckCircle2 size={18} className="mt-0.5 shrink-0 text-primary" />
            <div className="space-y-1">
              <p className="font-bold text-foreground">Đã hoàn tất nhập danh sách thành viên</p>
              <p className="text-muted-foreground">
                Tổng dòng: <b>{result.totalRows}</b> · Thêm mới: <b className="text-primary">{result.importedCount}</b> · Đã có sẵn/Bỏ qua: <b>{result.skippedCount}</b> · Xếp ban: <b>{result.departmentAssignedCount}</b> · Cần xem lại: <b>{result.errors.length}</b>
              </p>
            </div>
          </div>
          {result.errors.length > 0 && (
            <div className="max-h-52 overflow-y-auto rounded-xl border border-border">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-border bg-secondary/60 text-[11px] font-bold text-muted-foreground">
                  <tr>
                    <th className="px-3 py-2">Dòng</th>
                    <th className="px-3 py-2">Định danh</th>
                    <th className="px-3 py-2">Lý do</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/60">
                  {result.errors.map((err, idx) => (
                    <tr key={`${err.rowNumber}-${idx}`}>
                      <td className="px-3 py-1.5 font-mono">{parsedRows[err.rowNumber - 1]?.line ?? err.rowNumber}</td>
                      <td className="px-3 py-1.5 font-mono" data-no-i18n="true">{err.identifier || "—"}</td>
                      <td className="px-3 py-1.5 text-destructive">{err.message}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      ) : (
        <>
          <FormField label="Dữ liệu CSV / danh sách email hoặc MSSV" required>
            <Textarea
              rows={6}
              maxLength={80000}
              value={rawText}
              onChange={(e) => setRawText(e.target.value)}
              placeholder={"email,studentCode,departmentName\n22110001@st.vju.ac.vn,22110001,Ban Truyền thông"}
              className="font-mono text-xs"
            />
          </FormField>

          <label className="flex cursor-pointer items-center gap-2 text-xs text-foreground">
            <input
              type="checkbox"
              checked={assignDept}
              onChange={(e) => setAssignDept(e.target.checked)}
              className="size-4 accent-primary"
            />
            <span>Tự động phân ban nếu cột Ban chuyên môn khớp tên ban đang hoạt động của CLB</span>
          </label>

          {parsedRows.length > 0 && (
            <div className="space-y-1.5">
              <p className="text-xs font-semibold text-foreground">
                Xem trước ({parsedRows.length} dòng hợp lệ{parsedRows.length > 5 ? ", hiện 5 dòng đầu" : ""})
              </p>
              <div className="overflow-x-auto rounded-xl border border-border">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-border bg-secondary/60 text-[11px] font-bold text-muted-foreground">
                    <tr>
                      <th className="px-3 py-1.5">Email</th>
                      <th className="px-3 py-1.5">MSSV</th>
                      <th className="px-3 py-1.5">Ban chuyên môn</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/60">
                    {parsedRows.slice(0, 5).map((r, idx) => (
                      <tr key={idx}>
                        <td className="px-3 py-1.5 font-mono" data-no-i18n="true">{r.email || "—"}</td>
                        <td className="px-3 py-1.5 font-mono" data-no-i18n="true">{r.studentCode || "—"}</td>
                        <td className="px-3 py-1.5">{r.departmentName || "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </>
      )}
    </ModalShell>
  );
}
