"use client";

import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { Check, ListChecks } from "lucide-react";
import { apiModel, Department, Membership } from "@/lib/api";
import { ModalShell } from "@/components/shared/Overlays";
import { describeError } from "@/components/shared/ListPage";
import { Badge } from "@/components/ui/badge";
import { FormField, Input, Select } from "@/components/ui/input";
import { cn } from "@/lib/utils";

interface ChecklistItem {
  title: string;
  description: string;
  priority: "HIGH" | "MEDIUM" | "LOW";
  dayOffset: number;
}

interface TaskTemplate {
  id: string;
  name: string;
  subtitle: string;
  items: ChecklistItem[];
}

const TASK_TEMPLATES: TaskTemplate[] = [
  {
    id: "workshop-event",
    name: "Tổ chức Workshop / Sự kiện",
    subtitle: "Quy trình chuẩn từ lên kế hoạch, truyền thông, hậu cần đến tổng kết",
    items: [
      {
        title: "Lập kế hoạch & dự trù kinh phí sự kiện",
        description: "Xác định mục tiêu, timeline chi tiết, phân công đầu mối và bảng dự trù thu chi.",
        priority: "HIGH",
        dayOffset: 2,
      },
      {
        title: "Đặt phòng / địa điểm & xin giấy phép tổ chức",
        description: "Đăng ký cơ sở vật chất, chốt kịch bản duyệt kế hoạch với Ban Chủ nhiệm / Đoàn trường.",
        priority: "HIGH",
        dayOffset: 3,
      },
      {
        title: "Thiết kế ấn phẩm & triển khai bài truyền thông",
        description: "Chuẩn bị poster, banner, bài đăng Fanpage và khung avatar truyền thông sự kiện.",
        priority: "MEDIUM",
        dayOffset: 4,
      },
      {
        title: "Mở form đăng ký & tổng hợp danh sách tham dự",
        description: "Theo dõi lượt đăng ký, gửi email xác nhận và nhắc lịch trước ngày diễn ra.",
        priority: "MEDIUM",
        dayOffset: 5,
      },
      {
        title: "Chuẩn bị hậu cần, âm thanh & điểm danh QR",
        description: "Kiểm tra thiết bị trình chiếu, standee, quà diễn giả và kiểm thử mã QR check-in.",
        priority: "HIGH",
        dayOffset: 6,
      },
      {
        title: "Tổng kết sự kiện, thu feedback & cấp chứng nhận",
        description: "Đăng bài recap, tổng hợp khảo sát người tham dự, quyết toán quỹ và phát chứng nhận.",
        priority: "LOW",
        dayOffset: 8,
      },
    ],
  },
  {
    id: "recruitment-drive",
    name: "Chạy đợt tuyển thành viên",
    subtitle: "Checklist trọn gói mở đơn, phỏng vấn và đón thành viên mới",
    items: [
      {
        title: "Chốt chỉ tiêu & mở biểu mẫu đăng ký tuyển mới",
        description: "Thống nhất số lượng theo từng ban, cập nhật câu hỏi biểu mẫu và thời hạn nhận đơn.",
        priority: "HIGH",
        dayOffset: 1,
      },
      {
        title: "Triển khai chiến dịch truyền thông tuyển quân",
        description: "Lên lịch bài giới thiệu CLB, hoạt động nổi bật các ban và giải đáp thắc mắc ứng viên.",
        priority: "MEDIUM",
        dayOffset: 3,
      },
      {
        title: "Sàng lọc hồ sơ & lên lịch phỏng vấn ứng viên",
        description: "Phân loại hồ sơ theo ban nguyện vọng và gửi lịch phỏng vấn hàng loạt cho ứng viên.",
        priority: "HIGH",
        dayOffset: 6,
      },
      {
        title: "Tổ chức phỏng vấn & chấm điểm đánh giá",
        description: "Điều phối phòng phỏng vấn, ghi nhận điểm rubric 3 tiêu chí và nhận xét nội bộ.",
        priority: "HIGH",
        dayOffset: 8,
      },
      {
        title: "Gửi kết quả trúng tuyển & tổ chức gặp mặt thành viên mới",
        description: "Duyệt hồ sơ trúng tuyển, gửi email thông báo và tổ chức buổi First Meeting gắn kết.",
        priority: "MEDIUM",
        dayOffset: 10,
      },
    ],
  },
  {
    id: "weekly-meeting",
    name: "Sinh hoạt định kỳ CLB",
    subtitle: "Chuẩn bị nội dung, điểm danh và ghi biên bản họp hàng tuần",
    items: [
      {
        title: "Chốt nội dung chuyên đề & phân công diễn giả",
        description: "Xác nhận chủ đề buổi sinh hoạt và người phụ trách trình bày hoặc điều phối thảo luận.",
        priority: "MEDIUM",
        dayOffset: 2,
      },
      {
        title: "Gửi thông báo lịch sinh hoạt tới thành viên",
        description: "Thông báo thời gian, địa điểm và tài liệu cần chuẩn bị trước buổi họp.",
        priority: "LOW",
        dayOffset: 3,
      },
      {
        title: "Chuẩn bị tài liệu, slide & điểm danh buổi sinh hoạt",
        description: "Kiểm tra slide, phòng họp và ghi nhận danh sách thành viên tham gia.",
        priority: "MEDIUM",
        dayOffset: 5,
      },
      {
        title: "Ghi biên bản họp & tổng hợp đầu việc tuần tới",
        description: "Lưu biên bản lên kho tài liệu CLB và phân công các đầu việc phát sinh sau buổi họp.",
        priority: "LOW",
        dayOffset: 6,
      },
    ],
  },
];

function todayDateInput() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function buildDeadlineIso(baseDateStr: string, dayOffset: number): string {
  const [y, m, d] = baseDateStr.split("-").map(Number);
  const dt = new Date(y, (m || 1) - 1, (d || 1) + dayOffset, 23, 59, 0, 0);
  return dt.toISOString();
}

export function TaskTemplateModal({
  clubId,
  open,
  onClose,
  createDeptScopeAll,
  allowedCreateDepts,
  members,
  defaultAssigneeId,
  onCreated,
  onError,
}: {
  clubId: string;
  open: boolean;
  onClose: () => void;
  createDeptScopeAll: boolean;
  allowedCreateDepts: Department[];
  members: Membership[];
  defaultAssigneeId?: string;
  onCreated: (count: number, templateName: string) => void;
  onError: (msg: string) => void;
}) {
  const [selectedId, setSelectedId] = useState(TASK_TEMPLATES[0].id);
  const [departmentId, setDepartmentId] = useState(() =>
    !createDeptScopeAll && allowedCreateDepts[0] ? allowedCreateDepts[0].id : "",
  );
  const [assigneeId, setAssigneeId] = useState(() => {
    if (defaultAssigneeId && members.some((m) => m.userId === defaultAssigneeId)) {
      return defaultAssigneeId;
    }
    return members[0]?.userId ?? "";
  });
  const [baseDate, setBaseDate] = useState(() => todayDateInput());
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);

  const selectedTemplate =
    TASK_TEMPLATES.find((t) => t.id === selectedId) ?? TASK_TEMPLATES[0];

  const applyMutation = useMutation({
    mutationFn: async () => {
      if (!assigneeId) {
        throw new Error("Vui lòng chọn người phụ trách mặc định cho bộ công việc.");
      }
      if (!baseDate) {
        throw new Error("Vui lòng chọn ngày bắt đầu hợp lệ.");
      }
      if (!createDeptScopeAll && !departmentId) {
        throw new Error("Vui lòng chọn ban phụ trách.");
      }
      const total = selectedTemplate.items.length;
      setProgress({ done: 0, total });
      let created = 0;
      for (const item of selectedTemplate.items) {
        await apiModel.createTask(clubId, {
          title: item.title,
          description: item.description,
          priority: item.priority,
          departmentId: departmentId || undefined,
          assigneeId,
          deadline: buildDeadlineIso(baseDate, item.dayOffset),
        });
        created += 1;
        setProgress({ done: created, total });
      }
      return { created, name: selectedTemplate.name };
    },
    onSuccess: ({ created, name }) => {
      setProgress(null);
      onCreated(created, name);
      onClose();
    },
    onError: (e) => {
      setProgress(null);
      onError(describeError(e));
    },
  });

  const submitDisabled =
    !assigneeId || !baseDate || (!createDeptScopeAll && !departmentId);

  return (
    <ModalShell
      open={open}
      onClose={onClose}
      title="Tạo nhanh từ bộ mẫu công việc"
      icon={<ListChecks />}
      size="lg"
      onSubmit={() => applyMutation.mutate()}
      submitLabel={
        progress
          ? `Đang tạo ${progress.done}/${progress.total}...`
          : `Tạo ${selectedTemplate.items.length} công việc`
      }
      submitLoading={applyMutation.isPending}
      submitDisabled={submitDisabled}
    >
      <div className="space-y-2">
        <p className="text-xs font-semibold text-muted-foreground">
          Chọn 1 bộ checklist mẫu cho hoạt động CLB:
        </p>
        <div className="grid gap-2 sm:grid-cols-3">
          {TASK_TEMPLATES.map((tpl) => {
            const active = tpl.id === selectedTemplate.id;
            return (
              <button
                key={tpl.id}
                type="button"
                disabled={applyMutation.isPending}
                onClick={() => setSelectedId(tpl.id)}
                className={cn(
                  "flex flex-col justify-between rounded-xl border p-3 text-left transition-colors",
                  active
                    ? "border-primary bg-primary/5 shadow-2xs"
                    : "border-border bg-card hover:border-primary/40",
                )}
              >
                <div>
                  <div className="flex items-start justify-between gap-1.5">
                    <span className="text-xs font-bold text-foreground">{tpl.name}</span>
                    {active && <Check size={14} className="shrink-0 text-primary" />}
                  </div>
                  <p className="mt-1 text-[11px] leading-snug text-muted-foreground">
                    {tpl.subtitle}
                  </p>
                </div>
                <div className="mt-2.5">
                  <Badge tone={active ? "primary" : "neutral"} dot={false}>
                    {tpl.items.length} việc
                  </Badge>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      <div className="grid items-start gap-3 sm:grid-cols-3">
        <FormField label="Ban phụ trách" required={!createDeptScopeAll}>
          <Select
            value={departmentId}
            onChange={(e) => setDepartmentId(e.target.value)}
            disabled={applyMutation.isPending}
          >
            {createDeptScopeAll && <option value="">Toàn CLB</option>}
            {allowedCreateDepts.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name}
              </option>
            ))}
          </Select>
        </FormField>
        <FormField label="Người phụ trách mặc định" required>
          <Select
            value={assigneeId}
            onChange={(e) => setAssigneeId(e.target.value)}
            disabled={applyMutation.isPending}
          >
            <option value="">Chọn thành viên…</option>
            {members.map((m) => (
              <option key={m.userId} value={m.userId}>
                {m.userFullName || m.userId.slice(0, 8)}
              </option>
            ))}
          </Select>
        </FormField>
        <FormField label="Ngày bắt đầu dự kiến" required>
          <Input
            type="date"
            value={baseDate}
            onChange={(e) => setBaseDate(e.target.value)}
            disabled={applyMutation.isPending}
          />
        </FormField>
      </div>

      <div className="rounded-xl border border-border bg-secondary/20 p-3">
        <p className="mb-2 text-xs font-bold text-foreground">
          Danh sách {selectedTemplate.items.length} đầu việc sẽ được tạo:
        </p>
        <ul className="max-h-48 space-y-1.5 overflow-y-auto text-xs">
          {selectedTemplate.items.map((item, idx) => (
            <li
              key={item.title}
              className="flex items-center justify-between gap-2 rounded-lg border border-border/70 bg-card px-2.5 py-1.5"
            >
              <span className="min-w-0 truncate font-medium text-foreground">
                {idx + 1}. {item.title}
              </span>
              <span className="shrink-0 font-mono text-[11px] font-semibold text-muted-foreground">
                +{item.dayOffset} ngày
              </span>
            </li>
          ))}
        </ul>
      </div>
    </ModalShell>
  );
}
