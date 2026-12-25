"use client";

import { useMemo } from "react";
import { Award, Building2, TrendingUp, UserCheck } from "lucide-react";
import type { ClubStatistics } from "@/types/statistics/statistics.types";
import { SvgGroupedColumnChart, type VerticalBarDatum } from "@/components/dashboard/DashboardSvgPrimitives";
import { Badge, StatusBadge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

function formatMonthLabel(monthKey: string) {
  const parts = monthKey.split("-");
  if (parts.length !== 2) return monthKey;
  return `T${Number(parts[1])}/${parts[0].slice(-2)}`;
}

export function OverviewChartsGrid({
  stats,
  showDepartmentsBlock = true,
}: {
  stats: ClubStatistics;
  showDepartmentsBlock?: boolean;
}) {
  const monthly = useMemo(() => stats.monthlyActivity ?? [], [stats.monthlyActivity]);
  const departments = useMemo(() => stats.departmentBreakdown ?? [], [stats.departmentBreakdown]);
  const topMembers = useMemo(() => stats.topActiveMembers ?? [], [stats.topActiveMembers]);

  const monthlyBarData = useMemo<VerticalBarDatum[]>(
    () =>
      monthly.map((m) => ({
        key: m.month,
        label: formatMonthLabel(m.month),
        subLabel: `Tháng ${m.month}`,
        primary: m.attendanceCount,
        secondary: m.eventsCount,
        badgeText: `${m.eventsCount} sự kiện`,
      })),
    [monthly],
  );

  const total6mEvents = monthly.reduce((sum, m) => sum + m.eventsCount, 0);
  const total6mAttendance = monthly.reduce((sum, m) => sum + m.attendanceCount, 0);

  const funnelSteps = useMemo(() => {
    const followers = stats.followersCount ?? 0;
    const invitations = stats.invitationsSent ?? 0;
    const submitted = stats.applicationsSubmitted ?? 0;
    const scheduled = stats.interviewsScheduled ?? 0;
    const confirmed = stats.interviewsConfirmed ?? 0;
    const approved = stats.approvedApplications ?? 0;
    const maxStep = Math.max(1, followers, invitations, submitted, scheduled, approved);

    return [
      {
        key: "followers",
        label: "Theo dõi CLB",
        value: followers,
        sub: "Sinh viên quan tâm",
        widthPct: Math.round((followers / maxStep) * 100),
        barClass: "bg-slate-400",
      },
      {
        key: "invitations",
        label: "Đã mời Email",
        value: invitations,
        sub: "Lời mời gửi đi",
        widthPct: Math.round((invitations / maxStep) * 100),
        barClass: "bg-slate-500",
      },
      {
        key: "submitted",
        label: "Nộp đơn",
        value: submitted,
        sub: `${stats.periodPendingApplications ?? 0} chờ duyệt`,
        widthPct: Math.round((submitted / maxStep) * 100),
        barClass: "bg-slate-700",
      },
      {
        key: "interviews",
        label: "Hẹn / Xác nhận PV",
        value: scheduled,
        sub: `${confirmed} xác nhận RSVP`,
        widthPct: Math.round((scheduled / maxStep) * 100),
        barClass: "bg-amber-500",
      },
      {
        key: "approved",
        label: "Trúng tuyển",
        value: approved,
        sub: `Tỷ lệ duyệt ${stats.approvalRate ?? 0}%`,
        widthPct: Math.round((approved / maxStep) * 100),
        barClass: "bg-primary",
      },
    ];
  }, [stats]);

  const maxDeptMembers = Math.max(1, ...departments.map((d) => d.activeMembers));

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      {/* 1. 6-Month Activity Trend */}
      <ChartCard
        icon={<TrendingUp size={15} />}
        title="Xu hướng hoạt động 6 tháng"
        badge={
          <Badge tone="primary" dot={false}>
            {total6mEvents} SK · {total6mAttendance} lượt
          </Badge>
        }
      >
        <SvgGroupedColumnChart
          data={monthlyBarData}
          primaryLabel="Lượt điểm danh"
          secondaryLabel="Số sự kiện"
          emptyText="Chưa có dữ liệu hoạt động trong 6 tháng gần đây."
        />
      </ChartCard>

      {/* 2. 5-Step Recruitment Funnel */}
      <ChartCard
        icon={<UserCheck size={15} />}
        title="Phễu tuyển quân CLB"
        badge={<Badge tone="primary" dot={false}>{stats.applicationsSubmitted ?? 0} hồ sơ</Badge>}
      >
        <div className="space-y-3">
          {funnelSteps.map((step, index) => (
            <div key={step.key} className="space-y-1">
              <div className="flex items-center justify-between gap-2 text-xs">
                <div className="flex min-w-0 items-center gap-2">
                  <span className="grid size-5 shrink-0 place-items-center rounded-md bg-muted font-mono text-[10px] font-bold text-muted-foreground">
                    {index + 1}
                  </span>
                  <span className="truncate font-semibold text-foreground">{step.label}</span>
                  <span className="hidden truncate text-[11px] text-muted-foreground sm:inline">
                    · {step.sub}
                  </span>
                </div>
                <span className="shrink-0 font-mono text-xs font-bold tabular-nums text-foreground">
                  {step.value}
                </span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-muted/70">
                <div
                  className={cn("h-full rounded-full transition-all duration-300", step.barClass)}
                  style={{ width: step.value > 0 ? `${Math.max(4, step.widthPct)}%` : "0%" }}
                />
              </div>
            </div>
          ))}
        </div>
      </ChartCard>

      {/* 3. Department Comparison */}
      {showDepartmentsBlock && (
        <ChartCard
          icon={<Building2 size={15} />}
          title="So sánh Ban chuyên môn"
          badge={<Badge tone="neutral" dot={false}>{departments.length} ban</Badge>}
        >
          {departments.length === 0 ? (
            <p className="py-8 text-center text-xs text-muted-foreground">
              Câu lạc bộ chưa có ban chuyên môn nào.
            </p>
          ) : (
            <div className="space-y-2.5">
              {departments.map((dept) => {
                const memberPct = Math.round((dept.activeMembers / maxDeptMembers) * 100);
                const totalTasks = dept.completedTasks + dept.openTasks;
                const taskPct = totalTasks > 0 ? Math.round((dept.completedTasks / totalTasks) * 100) : 0;
                return (
                  <div
                    key={dept.departmentId}
                    className="rounded-lg border border-border/75 bg-background/60 px-3 py-2 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex min-w-0 items-center gap-2">
                        <span className="truncate font-bold text-foreground">{dept.departmentName}</span>
                        <StatusBadge status={dept.status} />
                      </div>
                      <span className="shrink-0 font-mono text-[11px] font-bold tabular-nums text-foreground">
                        {dept.activeMembers} TV
                      </span>
                    </div>
                    <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-muted">
                      <div
                        className="h-full rounded-full bg-primary transition-all"
                        style={{ width: dept.activeMembers > 0 ? `${Math.max(6, memberPct)}%` : "0%" }}
                      />
                    </div>
                    <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2 text-[11px] text-muted-foreground">
                      <span>
                        Việc: <strong className="font-mono text-foreground">{dept.completedTasks}</strong> xong ·{" "}
                        <strong className="font-mono text-slate-700">{dept.openTasks}</strong> mở ({taskPct}%)
                      </span>
                      <span className="font-mono">
                        NV1: <strong className="text-primary">{dept.firstChoiceApplications}</strong> · NV2:{" "}
                        {dept.secondChoiceApplications}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </ChartCard>
      )}

      {/* 4. Top Active Members */}
      <ChartCard
        icon={<Award size={15} />}
        title="Top thành viên tích cực"
        badge={<Badge tone="primary" dot={false}>Top {topMembers.length}</Badge>}
      >
        {topMembers.length === 0 ? (
          <p className="py-8 text-center text-xs text-muted-foreground">
            Chưa có dữ liệu điểm danh hoặc nghiệm thu công việc trong kỳ này.
          </p>
        ) : (
          <div className="space-y-2">
            {topMembers.map((member, idx) => (
              <div
                key={member.userId}
                className="flex items-center justify-between gap-3 rounded-lg border border-border/75 bg-background/60 px-3 py-2 text-xs"
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <span
                    className={cn(
                      "grid size-6 shrink-0 place-items-center rounded-full font-mono text-[11px] font-extrabold",
                      idx === 0
                        ? "bg-primary text-primary-foreground"
                        : idx < 3
                          ? "bg-amber-100 text-amber-800"
                          : "bg-muted text-muted-foreground",
                    )}
                  >
                    {idx + 1}
                  </span>
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-foreground">{member.fullName}</p>
                    <p className="truncate text-[11px] text-muted-foreground">
                      {member.studentCode ? `${member.studentCode} · ` : ""}
                      {member.attendedEvents} sự kiện · {member.completedTasks} việc xong
                    </p>
                  </div>
                </div>
                <span className="shrink-0 rounded-md bg-primary/10 px-2 py-0.5 font-mono text-xs font-extrabold tabular-nums text-primary">
                  {member.score} đ
                </span>
              </div>
            ))}
            <p className="pt-1 text-[10.5px] text-muted-foreground">
              Điểm tích cực = Sự kiện tham gia × 2 + Công việc đã nghiệm thu.
            </p>
          </div>
        )}
      </ChartCard>
    </div>
  );
}

function ChartCard({
  icon,
  title,
  badge,
  children,
}: {
  icon: React.ReactNode;
  title: string;
  badge?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section className="min-w-0 rounded-xl border border-border bg-card p-4 shadow-2xs">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/70 pb-2.5">
        <div className="flex items-center gap-2">
          <span className="grid size-7 place-items-center rounded-lg bg-primary/10 text-primary">{icon}</span>
          <h3 className="text-xs font-bold uppercase tracking-wider text-foreground">{title}</h3>
        </div>
        {badge}
      </div>
      <div className="mt-3.5">{children}</div>
    </section>
  );
}
