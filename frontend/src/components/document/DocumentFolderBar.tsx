"use client";

import { Archive, Folder, FolderOpen } from "lucide-react";
import type { DocumentApprovalStatus, DocumentItem } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/input";
import { cn } from "@/lib/utils";

export const DOCUMENT_FOLDER_PRESETS = [
  { path: "/Ke-hoach", label: "Kế hoạch" },
  { path: "/Cong-van", label: "Công văn" },
  { path: "/Minh-chung", label: "Minh chứng" },
  { path: "/Bieu-mau-VJU", label: "Biểu mẫu VJU" },
  { path: "/Bao-cao-tong-ket", label: "Báo cáo tổng kết" },
  { path: "/Ban-Su-Kien", label: "Ban Sự kiện" },
  { path: "/Ban-Truyen-Thong", label: "Ban Truyền thông" },
  { path: "/Ban-Van-Phong", label: "Ban Văn phòng" },
  { path: "/Ban-Doi-Ngoai", label: "Ban Đối ngoại" },
] as const;

export const ACADEMIC_TERM_PRESETS = [
  "2026-2027-HK1",
  "2026-2027-HK2",
  "2025-2026-HK2",
  "2025-2026-HK1",
] as const;

export function DocumentFolderBar({
  docs,
  folderFilter,
  onChangeFolder,
  termFilter,
  onChangeTerm,
  approvalFilter,
  onChangeApproval,
  canExportZip,
  exportingZip,
  onExportZip,
}: {
  docs: DocumentItem[];
  folderFilter: string;
  onChangeFolder: (folder: string) => void;
  termFilter: string;
  onChangeTerm: (term: string) => void;
  approvalFilter: DocumentApprovalStatus | "";
  onChangeApproval: (status: DocumentApprovalStatus | "") => void;
  canExportZip: boolean;
  exportingZip: boolean;
  onExportZip: () => void;
}) {
  const folderSet = new Map<string, string>();
  for (const p of DOCUMENT_FOLDER_PRESETS) folderSet.set(p.path, p.label);
  if (folderFilter && !folderSet.has(folderFilter)) folderSet.set(folderFilter, folderFilter);
  for (const d of docs) {
    if (d.folderPath && !folderSet.has(d.folderPath)) {
      folderSet.set(d.folderPath, d.folderPath.replace(/^\//, ""));
    }
  }

  const terms = new Set<string>(ACADEMIC_TERM_PRESETS);
  if (termFilter) terms.add(termFilter);
  for (const d of docs) {
    if (d.academicTerm) terms.add(d.academicTerm);
  }

  return (
    <div className="flex flex-col gap-2 border-b border-border bg-secondary/20 px-3 py-2 sm:px-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => onChangeFolder("")}
            className={cn(
              "inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition-colors",
              !folderFilter
                ? "border-primary/40 bg-primary/10 text-primary"
                : "border-border bg-card text-muted-foreground hover:border-primary/30 hover:text-foreground"
            )}
          >
            {!folderFilter ? <FolderOpen size={12} /> : <Folder size={12} />}
            Tất cả thư mục
          </button>
          {Array.from(folderSet.entries()).map(([path, label]) => {
            const active = folderFilter === path;
            return (
              <button
                key={path}
                type="button"
                onClick={() => onChangeFolder(active ? "" : path)}
                className={cn(
                  "inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-medium transition-colors",
                  active
                    ? "border-primary/40 bg-primary/10 text-primary"
                    : "border-border bg-card text-muted-foreground hover:border-primary/30 hover:text-foreground"
                )}
              >
                {active ? <FolderOpen size={12} /> : <Folder size={12} />}
                {label}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <Select
            aria-label="Lọc theo học kỳ"
            value={termFilter}
            onChange={(e) => onChangeTerm(e.target.value)}
            className="h-7 w-auto min-w-[132px] text-[11px]"
          >
            <option value="">Mọi học kỳ</option>
            {Array.from(terms).map((term) => (
              <option key={term} value={term}>
                {term}
              </option>
            ))}
          </Select>
          <Select
            aria-label="Lọc theo trạng thái duyệt"
            value={approvalFilter}
            onChange={(e) => onChangeApproval(e.target.value as DocumentApprovalStatus | "")}
            className="h-7 w-auto min-w-[136px] text-[11px]"
          >
            <option value="">Mọi trạng thái duyệt</option>
            <option value="DRAFT">Bản nháp</option>
            <option value="PENDING_APPROVAL">Chờ duyệt</option>
            <option value="APPROVED">Đã phê duyệt</option>
            <option value="REVISION_REQUESTED">Yêu cầu chỉnh sửa</option>
          </Select>
          {canExportZip && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-7 px-2.5 text-[11px]"
              disabled={exportingZip}
              onClick={onExportZip}
            >
              <Archive size={12} />
              {exportingZip ? "Đang nén ZIP…" : "Tải bộ hồ sơ (.ZIP)"}
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
