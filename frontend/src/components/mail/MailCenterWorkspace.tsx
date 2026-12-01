"use client";

import { ReactNode, useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { FileCode2, History, Mail } from "lucide-react";
import {
  apiModel,
  type EmailTemplateItem,
  type PreviewEmailTemplateInput,
  type UpdateEmailTemplateInput,
} from "@/lib/api";
import { qk } from "@/lib/api/query-keys";
import { describeError } from "@/components/shared/ListPage";
import { ClubMailConfigCard } from "@/components/mail/ClubMailConfigCard";
import { MailDeliveryLogsTable } from "@/components/mail/MailDeliveryLogsTable";
import { MailTemplateEditor } from "@/components/mail/MailTemplateEditor";
import { MailTemplateList } from "@/components/mail/MailTemplateList";
import { MailTemplatePreview } from "@/components/mail/MailTemplatePreview";
import { toast } from "@/components/ui/toast";
import { cn } from "@/lib/utils";

type MailSubTab = "config" | "templates" | "logs";

interface MailCenterWorkspaceProps {
  scope: "system" | "club";
  clubId?: string;
  canEdit: boolean;
  defaultTestEmail: string;
  initialSubTab?: MailSubTab;
  systemConfigPanel?: ReactNode;
}

function toPreviewPayload(draft: UpdateEmailTemplateInput): PreviewEmailTemplateInput {
  return {
    subjectTemplate: draft.subjectTemplate,
    badgeLabel: draft.badgeLabel,
    headingTemplate: draft.headingTemplate,
    greetingTemplate: draft.greetingTemplate,
    bodyTemplate: draft.bodyTemplate,
    ctaLabel: draft.ctaLabel,
    ctaUrlTemplate: draft.ctaUrlTemplate,
    footerNote: draft.footerNote,
  };
}

function toDraft(tpl: EmailTemplateItem): UpdateEmailTemplateInput {
  return {
    enabled: tpl.enabled,
    subjectTemplate: tpl.subjectTemplate,
    badgeLabel: tpl.badgeLabel ?? "",
    headingTemplate: tpl.headingTemplate,
    greetingTemplate: tpl.greetingTemplate ?? "",
    bodyTemplate: tpl.bodyTemplate,
    ctaLabel: tpl.ctaLabel ?? "",
    ctaUrlTemplate: tpl.ctaUrlTemplate ?? "",
    footerNote: tpl.footerNote ?? "",
  };
}

export function MailCenterWorkspace({
  scope,
  clubId,
  canEdit,
  defaultTestEmail,
  initialSubTab = "templates",
  systemConfigPanel,
}: MailCenterWorkspaceProps) {
  const queryClient = useQueryClient();
  const [subTab, setSubTab] = useState<MailSubTab>(initialSubTab);
  const [selectedKey, setSelectedKey] = useState<string>("");
  const [draft, setDraft] = useState<UpdateEmailTemplateInput | null>(null);
  const [statusFilter, setStatusFilter] = useState("");
  const [templateFilter, setTemplateFilter] = useState("");
  const [logOffset, setLogOffset] = useState(0);
  const [retryingId, setRetryingId] = useState<string | null>(null);

  const isClub = scope === "club" && Boolean(clubId);

  const clubConfigQuery = useQuery({
    queryKey: qk.clubMailConfig(clubId ?? ""),
    queryFn: () => apiModel.clubMailConfig(clubId!),
    enabled: isClub,
  });

  const templatesQuery = useQuery({
    queryKey: isClub ? qk.clubMailTemplates(clubId!) : qk.systemMailTemplates(),
    queryFn: () => (isClub ? apiModel.clubMailTemplates(clubId!) : apiModel.systemMailTemplates()),
    enabled: !isClub || Boolean(clubId),
  });

  const templates = useMemo(() => templatesQuery.data ?? [], [templatesQuery.data]);
  const activeTemplate = useMemo(
    () => templates.find((t) => t.templateKey === selectedKey) ?? templates[0] ?? null,
    [templates, selectedKey],
  );

  const effectiveDraft = useMemo(() => {
    if (!activeTemplate) return null;
    if (draft && selectedKey === activeTemplate.templateKey) return draft;
    return toDraft(activeTemplate);
  }, [activeTemplate, draft, selectedKey]);

  const isDirty = useMemo(() => {
    if (!activeTemplate || !effectiveDraft) return false;
    return JSON.stringify(effectiveDraft) !== JSON.stringify(toDraft(activeTemplate));
  }, [activeTemplate, effectiveDraft]);

  const previewMutation = useMutation({
    mutationFn: (payload: { key: string; body: PreviewEmailTemplateInput }) =>
      isClub
        ? apiModel.previewClubMailTemplate(clubId!, payload.key, payload.body)
        : apiModel.previewSystemMailTemplate(payload.key, payload.body),
  });

  const triggerPreview = previewMutation.mutate;

  useEffect(() => {
    if (subTab !== "templates" || !activeTemplate || !effectiveDraft) return;
    const handle = setTimeout(() => {
      triggerPreview({
        key: activeTemplate.templateKey,
        body: toPreviewPayload(effectiveDraft),
      });
    }, 220);
    return () => clearTimeout(handle);
  }, [subTab, activeTemplate, effectiveDraft, triggerPreview]);

  const saveTemplateMutation = useMutation({
    mutationFn: () => {
      if (!activeTemplate || !effectiveDraft) throw new Error("No template selected");
      return isClub
        ? apiModel.updateClubMailTemplate(clubId!, activeTemplate.templateKey, effectiveDraft)
        : apiModel.updateSystemMailTemplate(activeTemplate.templateKey, effectiveDraft);
    },
    onSuccess: (updated) => {
      setSelectedKey(updated.templateKey);
      setDraft(toDraft(updated));
      queryClient.invalidateQueries({
        queryKey: isClub ? qk.clubMailTemplates(clubId!) : qk.systemMailTemplates(),
      });
      toast.success(`Đã lưu mẫu email "${updated.displayName}".`);
    },
    onError: (err) => toast.error(describeError(err)),
  });

  const resetTemplateMutation = useMutation({
    mutationFn: () => {
      if (!activeTemplate) throw new Error("No template selected");
      return isClub
        ? apiModel.resetClubMailTemplate(clubId!, activeTemplate.templateKey)
        : apiModel.resetSystemMailTemplate(activeTemplate.templateKey);
    },
    onSuccess: () => {
      setDraft(null);
      queryClient.invalidateQueries({
        queryKey: isClub ? qk.clubMailTemplates(clubId!) : qk.systemMailTemplates(),
      });
      toast.success("Đã khôi phục mẫu email về mặc định.");
    },
    onError: (err) => toast.error(describeError(err)),
  });

  const sendTestMutation = useMutation({
    mutationFn: (recipientEmail: string) => {
      if (!activeTemplate || !effectiveDraft) throw new Error("No template selected");
      const body = { recipientEmail, ...toPreviewPayload(effectiveDraft) };
      return isClub
        ? apiModel.testClubMailTemplate(clubId!, activeTemplate.templateKey, body)
        : apiModel.testSystemMailTemplate(activeTemplate.templateKey, body);
    },
    onSuccess: (log) => {
      queryClient.invalidateQueries({
        queryKey: isClub ? qk.clubMailLogs(clubId!) : qk.systemMailLogs(),
      });
      if (log.status === "SENT") {
        toast.success(`Đã gửi thư thử tới ${log.recipientEmail}.`);
      } else {
        toast.error(log.errorMessage ?? `Trạng thái gửi: ${log.status}`);
      }
    },
    onError: (err) => toast.error(describeError(err)),
  });

  const logsQuery = useQuery({
    queryKey: isClub
      ? qk.clubMailLogs(clubId!, statusFilter, templateFilter, logOffset)
      : qk.systemMailLogs(statusFilter, templateFilter, logOffset),
    queryFn: () => {
      const params = {
        status: statusFilter || undefined,
        templateKey: templateFilter || undefined,
        offset: logOffset,
        limit: 20,
      };
      return isClub ? apiModel.clubMailLogs(clubId!, params) : apiModel.systemMailLogs(params);
    },
    enabled: subTab === "logs" && (!isClub || Boolean(clubId)),
  });

  const retryMutation = useMutation({
    mutationFn: (logId: string) => {
      setRetryingId(logId);
      return isClub ? apiModel.retryClubMailLog(clubId!, logId) : apiModel.retrySystemMailLog(logId);
    },
    onSuccess: (updated) => {
      queryClient.invalidateQueries({
        queryKey: isClub ? qk.clubMailLogs(clubId!) : qk.systemMailLogs(),
      });
      if (updated.status === "SENT") {
        toast.success(`Đã gửi lại thành công tới ${updated.recipientEmail}.`);
      } else {
        toast.error(updated.errorMessage ?? "Gửi lại thất bại.");
      }
    },
    onError: (err) => toast.error(describeError(err)),
    onSettled: () => setRetryingId(null),
  });

  const tabs: { id: MailSubTab; label: string; icon: ReactNode }[] = [
    {
      id: "config",
      label: isClub ? "Cấu hình gửi mail CLB" : "Máy chủ SMTP hệ thống",
      icon: <Mail size={13} />,
    },
    {
      id: "templates",
      label: isClub ? "Mẫu Email CLB" : "Mẫu Email (Hệ thống & Mặc định)",
      icon: <FileCode2 size={13} />,
    },
    {
      id: "logs",
      label: "Nhật ký gửi mail",
      icon: <History size={13} />,
    },
  ];

  return (
    <div className="space-y-4">
      <div className="flex w-full items-center gap-1 overflow-x-auto rounded-xl border border-slate-200 bg-slate-50/70 p-1 sm:inline-flex sm:w-auto">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setSubTab(tab.id)}
            className={cn(
              "inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors",
              subTab === tab.id
                ? "bg-primary text-white shadow-2xs"
                : "text-slate-600 hover:bg-white hover:text-slate-900",
            )}
          >
            {tab.icon}
            {tab.label}
          </button>
        ))}
      </div>

      {subTab === "config" &&
        (isClub ? (
          clubConfigQuery.data ? (
            <ClubMailConfigCard
              key={clubConfigQuery.data.updatedAt ?? clubId}
              clubId={clubId!}
              config={clubConfigQuery.data}
              canEdit={canEdit}
              defaultTestEmail={defaultTestEmail}
            />
          ) : (
            <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-xs text-slate-500">
              Đang tải cấu hình email câu lạc bộ…
            </div>
          )
        ) : (
          systemConfigPanel
        ))}

      {subTab === "templates" && (
        <div className="grid gap-4 xl:grid-cols-[270px_minmax(0,1fr)] xl:items-start">
          <MailTemplateList
            templates={templates}
            selectedKey={activeTemplate?.templateKey ?? ""}
            scopeMode={scope}
            onSelect={(key) => {
              setSelectedKey(key);
              const found = templates.find((t) => t.templateKey === key);
              setDraft(found ? toDraft(found) : null);
            }}
          />

          {activeTemplate && effectiveDraft ? (
            <div className="space-y-4">
              <MailTemplateEditor
                template={activeTemplate}
                draft={effectiveDraft}
                canEdit={canEdit}
                isDirty={isDirty}
                saving={saveTemplateMutation.isPending}
                resetting={resetTemplateMutation.isPending}
                onChange={(next) => {
                  setSelectedKey(activeTemplate.templateKey);
                  setDraft(next);
                }}
                onSave={() => saveTemplateMutation.mutate()}
                onReset={() => resetTemplateMutation.mutate()}
              />

              <MailTemplatePreview
                preview={previewMutation.data}
                loading={previewMutation.isPending}
                canSendTest={canEdit}
                sendingTest={sendTestMutation.isPending}
                defaultTestEmail={defaultTestEmail}
                onRefreshPreview={() =>
                  previewMutation.mutate({
                    key: activeTemplate.templateKey,
                    body: toPreviewPayload(effectiveDraft),
                  })
                }
                onSendTest={(email) => sendTestMutation.mutate(email)}
              />
            </div>
          ) : (
            <div className="rounded-xl border border-slate-200 bg-white p-10 text-center text-xs text-slate-500">
              {templatesQuery.isLoading ? "Đang tải thư viện mẫu email…" : "Không có mẫu email nào."}
            </div>
          )}
        </div>
      )}

      {subTab === "logs" && (
        <MailDeliveryLogsTable
          data={logsQuery.data}
          loading={logsQuery.isFetching}
          templates={templates}
          statusFilter={statusFilter}
          templateFilter={templateFilter}
          showClubColumn={!isClub}
          canRetry={canEdit}
          retryingId={retryingId}
          onStatusChange={(next) => {
            setStatusFilter(next);
            setLogOffset(0);
          }}
          onTemplateChange={(next) => {
            setTemplateFilter(next);
            setLogOffset(0);
          }}
          onRefresh={() => logsQuery.refetch()}
          onRetry={(id) => retryMutation.mutate(id)}
          onPageChange={setLogOffset}
        />
      )}
    </div>
  );
}
