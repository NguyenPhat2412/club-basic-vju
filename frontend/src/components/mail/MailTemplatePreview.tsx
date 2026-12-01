"use client";

import { useState } from "react";
import { Eye, FileText, Monitor, RefreshCw, Send, Smartphone } from "lucide-react";
import type { EmailTemplatePreview } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

interface MailTemplatePreviewProps {
  preview: EmailTemplatePreview | undefined;
  loading: boolean;
  canSendTest: boolean;
  sendingTest: boolean;
  defaultTestEmail: string;
  onRefreshPreview: () => void;
  onSendTest: (recipientEmail: string) => void;
}

export function MailTemplatePreview({
  preview,
  loading,
  canSendTest,
  sendingTest,
  defaultTestEmail,
  onRefreshPreview,
  onSendTest,
}: MailTemplatePreviewProps) {
  const [viewport, setViewport] = useState<"desktop" | "mobile">("desktop");
  const [mode, setMode] = useState<"html" | "text">("html");
  const [recipientEmail, setRecipientEmail] = useState(defaultTestEmail);

  return (
    <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xs">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 bg-slate-50/70 px-4 py-2.5">
        <div className="flex items-center gap-2">
          <Eye size={14} className="text-primary" />
          <span className="text-[11px] font-bold uppercase tracking-wider text-primary">
            Xem trước giao diện email thực tế
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5">
            <button
              type="button"
              onClick={() => {
                setMode("html");
                setViewport("desktop");
              }}
              className={cn(
                "inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-semibold",
                mode === "html" && viewport === "desktop"
                  ? "bg-primary text-white"
                  : "text-slate-600 hover:bg-slate-50",
              )}
            >
              <Monitor size={12} />
              Desktop
            </button>
            <button
              type="button"
              onClick={() => {
                setMode("html");
                setViewport("mobile");
              }}
              className={cn(
                "inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-semibold",
                mode === "html" && viewport === "mobile"
                  ? "bg-primary text-white"
                  : "text-slate-600 hover:bg-slate-50",
              )}
            >
              <Smartphone size={12} />
              Mobile
            </button>
            <button
              type="button"
              onClick={() => setMode("text")}
              className={cn(
                "inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-semibold",
                mode === "text"
                  ? "bg-primary text-white"
                  : "text-slate-600 hover:bg-slate-50",
              )}
            >
              <FileText size={12} />
              Plaintext
            </button>
          </div>

          <Button
            type="button"
            size="sm"
            variant="outline"
            className="h-7 px-2"
            disabled={loading}
            onClick={onRefreshPreview}
            title="Cập nhật bản xem trước"
          >
            <RefreshCw size={12} className={loading ? "animate-spin" : ""} />
          </Button>
        </div>
      </div>

      {preview && (
        <div className="border-b border-slate-100 bg-white px-4 py-2 text-xs text-slate-600">
          <span className="font-semibold text-slate-400">Subject: </span>
          <span className="font-semibold text-slate-900">{preview.subject}</span>
        </div>
      )}

      <div className="flex justify-center bg-slate-100/80 p-3 sm:p-4">
        {loading && !preview ? (
          <div className="flex h-[360px] w-full items-center justify-center text-xs text-slate-500">
            Đang dựng bản xem trước…
          </div>
        ) : !preview ? (
          <div className="flex h-[280px] w-full items-center justify-center text-xs text-slate-500">
            Chọn một mẫu email để xem trước giao diện.
          </div>
        ) : mode === "html" ? (
          <iframe
            title="Email Live Preview"
            sandbox=""
            srcDoc={preview.html}
            className={cn(
              "h-[420px] rounded-lg border border-slate-200 bg-white shadow-xs transition-all",
              viewport === "mobile" ? "w-[360px] max-w-full" : "w-full",
            )}
          />
        ) : (
          <pre className="max-h-[420px] w-full overflow-auto whitespace-pre-wrap rounded-lg border border-slate-200 bg-white p-4 font-mono text-xs leading-relaxed text-slate-700">
            {preview.plainText}
          </pre>
        )}
      </div>

      {canSendTest && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 bg-slate-50/60 px-4 py-2.5">
          <span className="text-[11px] font-semibold text-slate-700">
            Gửi thử mẫu đang chỉnh tới email của bạn:
          </span>
          <div className="flex flex-1 items-center justify-end gap-2 sm:max-w-sm">
            <Input
              type="email"
              value={recipientEmail}
              onChange={(e) => setRecipientEmail(e.target.value)}
              placeholder="name@vju.ac.vn"
              className="h-8 bg-white text-xs"
            />
            <Button
              type="button"
              size="sm"
              className="h-8 shrink-0"
              disabled={!recipientEmail.trim() || sendingTest}
              onClick={() => onSendTest(recipientEmail.trim())}
            >
              <Send size={12} />
              {sendingTest ? "Đang gửi…" : "Gửi thử mẫu"}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
