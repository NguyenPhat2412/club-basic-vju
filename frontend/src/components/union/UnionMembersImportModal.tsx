"use client";

import { useMemo, useRef, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { Download, FileSpreadsheet, Upload } from "lucide-react";
import { apiModel } from "@/lib/api";
import { describeError } from "@/components/shared/ListPage";
import { ModalShell } from "@/components/shared/Overlays";
import { Notice } from "@/components/shared/States";
import { Button } from "@/components/ui/button";
import { FormField, Textarea } from "@/components/ui/input";
import { parseUnionMembersCsv, UNION_IMPORT_BATCH, UNION_MEMBERS_SAMPLE_CSV } from "@/forms/club/union-member-csv";

type Result = { created: number; updated: number; errors: { line: number; identifier: string; message: string }[] };

export function UnionMembersImportModal({ onClose, onImported }: { onClose: () => void; onImported: () => void }) {
  const [rawText, setRawText] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);
  const rows = useMemo(() => parseUnionMembersCsv(rawText), [rawText]);

  const importMut = useMutation({
    mutationFn: async () => {
      const result: Result = { created: 0, updated: 0, errors: [] };
      for (let start = 0; start < rows.length; start += UNION_IMPORT_BATCH) {
        const batch = rows.slice(start, start + UNION_IMPORT_BATCH);
        const res = await apiModel.saveUnionMembers(
          batch.map(({ studentCode, fullName, cohort, branch, bookStatus }) => ({ studentCode, fullName, cohort, branch, bookStatus })),
        );
        result.created += res.createdCount;
        result.updated += res.updatedCount;
        result.errors.push(...res.errors.map((e) => ({ ...e, line: batch[e.rowNumber - 1].line })));
      }
      return result;
    },
    // Also on failure: earlier batches of a long file may already be saved.
    onSettled: onImported,
  });
  const result = importMut.data;

  const downloadSample = () => {
    const url = URL.createObjectURL(new Blob([UNION_MEMBERS_SAMPLE_CSV], { type: "text/csv;charset=utf-8;" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = "mau-so-doan-vien.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <ModalShell
      open
      onClose={onClose}
      title="Nhập Sổ Đoàn viên từ CSV"
      icon={<FileSpreadsheet />}
      size="lg"
      onSubmit={result ? undefined : () => importMut.mutate()}
      submitLabel={`Nhập ${rows.length} dòng`}
      submitLoading={importMut.isPending}
      submitDisabled={!rows.length}
    >
      <p className="text-xs text-muted-foreground">
        MSSV đã có trong sổ sẽ được cập nhật, ô để trống giữ nguyên dữ liệu cũ. MSSV mới cần đủ họ tên, khóa và chi đoàn.
      </p>
      {importMut.isError && <Notice tone="error">{describeError(importMut.error)}</Notice>}

      {result ? (
        <>
          <p role="status" className="rounded-xl border border-primary/25 bg-accent/60 p-3 text-sm">
            Thêm mới: <b>{result.created}</b> · Cập nhật: <b>{result.updated}</b> · Dòng lỗi: <b>{result.errors.length}</b>
          </p>
          {result.errors.length > 0 && (
            <div className="max-h-72 overflow-y-auto rounded-xl border border-border">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-border bg-secondary/60 font-bold text-muted-foreground">
                  <tr>
                    <th className="px-3 py-2">Dòng</th>
                    <th className="px-3 py-2">MSSV</th>
                    <th className="px-3 py-2">Lý do</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/60">
                  {result.errors.map((e) => (
                    <tr key={e.line}>
                      <td className="px-3 py-1.5 font-mono">{e.line}</td>
                      <td className="px-3 py-1.5 font-mono" data-no-i18n="true">{e.identifier || "—"}</td>
                      <td className="px-3 py-1.5 text-destructive">{e.message}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      ) : (
        <>
          <div className="flex flex-wrap gap-1.5">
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
              onChange={async (e) => {
                const input = e.target;
                const file = input.files?.[0];
                if (file) setRawText(await file.text());
                input.value = "";
              }}
            />
          </div>
          <FormField label="Dữ liệu CSV" required>
            <Textarea
              rows={10}
              maxLength={1_000_000}
              value={rawText}
              onChange={(e) => setRawText(e.target.value)}
              placeholder={"MSSV,Họ tên,Khóa,Chi đoàn,Tình trạng sổ"}
              className="font-mono text-xs"
            />
          </FormField>
        </>
      )}
    </ModalShell>
  );
}
