"use client";

import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { Lock, Save, Star } from "lucide-react";
import { apiModel, Application } from "@/lib/api";
import { Section } from "@/components/shared/Overlays";
import { describeError } from "@/components/shared/ListPage";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { FormField, Textarea } from "@/components/ui/input";
import { cn, formatDateTime } from "@/lib/utils";

interface InterviewRubricSectionProps {
  clubId: string;
  application: Application;
  canReview: boolean;
  onUpdated: (updated: Application, notice: string) => void;
  onError: (msg: string) => void;
}

const CRITERIA = [
  { key: "motivation" as const, label: "Động lực tham gia" },
  { key: "skills" as const, label: "Kỹ năng chuyên môn" },
  { key: "fit" as const, label: "Mức độ phù hợp ban" },
];

export function InterviewRubricSection({
  clubId,
  application,
  canReview,
  onUpdated,
  onError,
}: InterviewRubricSectionProps) {
  const isTerminalBlocked =
    application.status === "REJECTED" || application.status === "CANCELLED";

  const [scoreMotivation, setScoreMotivation] = useState<number>(
    () => application.interviewScoreMotivation ?? 0,
  );
  const [scoreSkills, setScoreSkills] = useState<number>(
    () => application.interviewScoreSkills ?? 0,
  );
  const [scoreFit, setScoreFit] = useState<number>(
    () => application.interviewScoreFit ?? 0,
  );
  const [evaluationNote, setEvaluationNote] = useState<string>(
    () => application.interviewEvaluationNote ?? "",
  );

  const evaluateMutation = useMutation({
    mutationFn: () => {
      if (scoreMotivation < 1 || scoreSkills < 1 || scoreFit < 1) {
        throw new Error("Vui lòng chấm đủ cả 3 tiêu chí phỏng vấn (1–5 sao).");
      }
      return apiModel.evaluateApplicationInterview(clubId, application.id, {
        scoreMotivation,
        scoreSkills,
        scoreFit,
        evaluationNote: evaluationNote.trim() || undefined,
      });
    },
    onSuccess: (updated) => {
      setScoreMotivation(updated.interviewScoreMotivation ?? scoreMotivation);
      setScoreSkills(updated.interviewScoreSkills ?? scoreSkills);
      setScoreFit(updated.interviewScoreFit ?? scoreFit);
      setEvaluationNote(updated.interviewEvaluationNote ?? "");
      onUpdated(updated, "Đã lưu bảng điểm đánh giá phỏng vấn nội bộ.");
    },
    onError: (e) => onError(describeError(e)),
  });

  if (!canReview) return null;

  const scores = { motivation: scoreMotivation, skills: scoreSkills, fit: scoreFit };
  const setScore = {
    motivation: setScoreMotivation,
    skills: setScoreSkills,
    fit: setScoreFit,
  };

  const allScored = scoreMotivation > 0 && scoreSkills > 0 && scoreFit > 0;
  const computedAvg = allScored
    ? ((scoreMotivation + scoreSkills + scoreFit) / 3).toFixed(1)
    : application.interviewAverageScore != null
      ? application.interviewAverageScore.toFixed(1)
      : null;

  return (
    <Section title="Đánh giá phỏng vấn nội bộ" icon={<Star />}>
      <div className="space-y-3 rounded-lg border border-border bg-card p-3">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-2">
          <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-muted-foreground">
            <Lock size={12} className="shrink-0" />
            Chỉ hiển thị với Ban Chủ nhiệm / người duyệt đơn
          </span>
          {computedAvg && (
            <Badge tone="primary" dot={false}>
              <Star size={11} className="fill-current" />
              TB: {computedAvg} / 5
            </Badge>
          )}
        </div>

        <div className="space-y-2">
          {CRITERIA.map((c) => {
            const val = scores[c.key];
            return (
              <div
                key={c.key}
                className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-border/70 bg-secondary/20 px-2.5 py-1.5"
              >
                <span className="text-xs font-semibold text-foreground">{c.label}</span>
                <div className="flex items-center gap-1" role="radiogroup" aria-label={c.label}>
                  {[1, 2, 3, 4, 5].map((star) => {
                    const active = star <= val;
                    return (
                      <button
                        key={star}
                        type="button"
                        role="radio"
                        aria-checked={val === star}
                        aria-label={`${c.label}: ${star} sao`}
                        disabled={isTerminalBlocked || evaluateMutation.isPending}
                        onClick={() => setScore[c.key](star)}
                        className={cn(
                          "inline-flex size-7 items-center justify-center rounded-md border transition-colors",
                          active
                            ? "border-primary/35 bg-primary/10 text-primary"
                            : "border-transparent bg-transparent text-muted-foreground hover:border-border hover:bg-card hover:text-foreground",
                          (isTerminalBlocked || evaluateMutation.isPending) &&
                            "cursor-not-allowed opacity-60",
                        )}
                      >
                        <Star size={14} className={active ? "fill-primary text-primary" : ""} />
                      </button>
                    );
                  })}
                  <span className="ml-1 w-7 text-right font-mono text-[11px] font-bold text-foreground tabular-nums">
                    {val > 0 ? `${val}/5` : "—"}
                  </span>
                </div>
              </div>
            );
          })}
        </div>

        <FormField label="Nhận xét nội bộ sau phỏng vấn">
          <Textarea
            rows={2}
            maxLength={1000}
            value={evaluationNote}
            onChange={(e) => setEvaluationNote(e.target.value)}
            placeholder="Ghi lại điểm mạnh, lưu ý phân ban hoặc đề xuất sau buổi phỏng vấn..."
            disabled={isTerminalBlocked || evaluateMutation.isPending}
          />
        </FormField>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
          <span className="text-[11px] text-muted-foreground">
            {application.interviewEvaluatedAt
              ? `Cập nhật lần cuối: ${formatDateTime(application.interviewEvaluatedAt)}`
              : "Chưa có điểm đánh giá"}
          </span>
          {!isTerminalBlocked && (
            <Button
              size="sm"
              onClick={() => evaluateMutation.mutate()}
              disabled={!allScored || evaluateMutation.isPending}
            >
              <Save size={13} />
              {evaluateMutation.isPending ? "Đang lưu..." : "Lưu đánh giá"}
            </Button>
          )}
        </div>
      </div>
    </Section>
  );
}
