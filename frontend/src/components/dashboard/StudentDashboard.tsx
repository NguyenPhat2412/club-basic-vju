"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { ArrowRight, ClipboardCheck, ClipboardList, Compass, UsersRound } from "lucide-react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { qk } from "@/lib/api/query-keys";
import { apiModel, ApplicationSummary, User } from "@/lib/api";
import { useUnreadNotificationSummary } from "@/hooks/notification/useGlobalRealtimeNotifications";
import { clubSlugFromCode } from "@/lib/media";
import { describeError } from "@/components/shared/ListPage";
import { BreadcrumbToolbar } from "@/components/shared/BreadcrumbToolbar";
import { ClubAvatar, useClubMediaCatalog } from "@/components/shared/ClubMedia";
import { StatSummaryStrip } from "@/components/shared/StatCards";
import { Badge, StatusBadge } from "@/components/ui/badge";
import { VjuButtonOrnament } from "@/components/shared/VjuButtonOrnament";
import { toast } from "@/components/ui/toast";
import { formatDateTime, formatDay } from "@/lib/utils";
import { UpcomingInterviewsBanner } from "@/components/application/UpcomingInterviewsBanner";
import {
  buildStudentUpcomingEvents,
  DashboardEmptyHint,
  DashboardLatestNotifications,
  DashboardSectionPanel,
  StudentDashboardSidebar,
} from "./StudentDashboardSidebar";

const DONE_TASKS = new Set(["DONE", "COMPLETED", "VERIFIED", "CANCELLED"]);

export function StudentDashboard({ user }: { user: User }) {
  const queryClient = useQueryClient();
  const [now] = useState(() => Date.now());
  const mediaCatalog = useClubMediaCatalog(true);

  const memberships = useQuery({ queryKey: qk.dashboard("memberships"), queryFn: () => apiModel.myMemberships() });
  const applications = useQuery({
    queryKey: qk.dashboard("my-applications"),
    queryFn: () => apiModel.myApplications(),
  });
  const tasks = useQuery({ queryKey: qk.dashboard("my-tasks"), queryFn: () => apiModel.myTasks() });
  const calendar = useQuery({ queryKey: qk.dashboard("my-calendar"), queryFn: () => apiModel.myCalendar() });
  const publicEvents = useQuery({
    queryKey: qk.dashboard("public-events"),
    queryFn: () => apiModel.publicEvents(0, 10),
  });
  const publicClubs = useQuery({
    queryKey: qk.dashboard("public-clubs"),
    queryFn: () => apiModel.publicClubs("", "", 0, 100),
  });
  const notifications = useQuery({
    queryKey: qk.notifications(),
    queryFn: () => apiModel.notifications(),
  });
  const unreadSummary = useUnreadNotificationSummary(true);

  const invalidateNotifications = () => {
    queryClient.invalidateQueries({ queryKey: qk.dashboard("notifications") });
    queryClient.invalidateQueries({ queryKey: qk.notifications() });
    queryClient.invalidateQueries({ queryKey: qk.unreadSummary() });
  };

  const cancel = useMutation({
    mutationFn: (id: string) => apiModel.cancelApplication(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: qk.dashboard("my-applications") });
      queryClient.invalidateQueries({ queryKey: qk.myApplications() });
    },
  });
  const markAllRead = useMutation({
    mutationFn: () => apiModel.markAllNotificationsRead(),
    onSuccess: invalidateNotifications,
  });
  const markOneRead = useMutation({
    mutationFn: (id: string) => apiModel.markNotificationRead(id),
    onSuccess: invalidateNotifications,
  });

  const myClubs = (memberships.data?.items ?? []).filter((m) => m.status !== "LEFT");
  const activeClubs = myClubs.filter((m) => m.status === "ACTIVE");
  const myApps = applications.data?.items ?? [];
  const pendingApps = myApps.filter((a) => a.status === "PENDING");
  const openTasks = (tasks.data?.items ?? []).filter((t) => !DONE_TASKS.has(t.status));
  const notifList = notifications.data?.items ?? [];
  const unread =
    unreadSummary.data?.unreadNotifications ?? notifList.filter((n) => !n.read).length;

  const busyClubIds = new Set([...myClubs.map((m) => m.clubId), ...pendingApps.map((a) => a.clubId)]);
  const suggestedClubs = (publicClubs.data?.items ?? []).filter((c) => !busyClubIds.has(c.id)).slice(0, 3);

  const events = buildStudentUpcomingEvents(calendar.data ?? [], publicEvents.data?.items ?? [], now);

  const loading = memberships.isPending || applications.isPending;
  const nextStep = loading
    ? null
    : pendingApps.length > 0
      ? {
          text: `Đơn vào ${pendingApps[0].clubName}${pendingApps.length > 1 ? ` và ${pendingApps.length - 1} CLB khác` : ""} đang chờ CLB xét duyệt.`,
          href: "/applications",
          action: "Xem đơn của tôi",
        }
      : activeClubs.length === 0
        ? {
            text: "Bạn chưa tham gia câu lạc bộ nào. Chọn một CLB phù hợp và điền đơn ứng tuyển ngay.",
            href: "/clubs",
            action: "Điền đơn ứng tuyển",
          }
        : openTasks.length > 0
          ? { text: `Bạn có ${openTasks.length} việc đang cần làm.`, href: "/schedule", action: "Xem công việc" }
          : {
              text: `Bạn đang là thành viên của ${activeClubs.length} câu lạc bộ.`,
              href: "/schedule",
              action: "Xem lịch hoạt động",
            };

  const confirmCancel = (app: ApplicationSummary) => {
    if (confirm(`Huỷ đơn đăng ký vào ${app.clubName}?`)) cancel.mutate(app.id);
  };

  const activeQueries = [
    memberships,
    applications,
    tasks,
    calendar,
    publicEvents,
    publicClubs,
    notifications,
    unreadSummary,
    mediaCatalog,
  ];
  const isRefreshing = activeQueries.some((q) => q.isFetching && !q.isPending);

  const handleRefresh = async () => {
    await Promise.all(activeQueries.map((q) => q.refetch()));
    toast.success("Đã làm mới dữ liệu tổng quan.");
  };

  return (
    <div className="flex min-h-full flex-1 flex-col">
      <BreadcrumbToolbar
        crumbs={[{ label: "Trang chủ", href: "/home" }, { label: "Tổng quan của tôi" }]}
        refreshing={isRefreshing}
        onRefresh={handleRefresh}
      />

      <div className="mx-auto w-full max-w-[1200px] space-y-5 px-4 py-5 sm:px-6">
        <section className="flex flex-col gap-4 rounded-xl border border-slate-200 bg-white p-4 shadow-2xs sm:flex-row sm:items-center sm:justify-between sm:p-5">
          <div className="flex min-w-0 items-start gap-3.5 sm:items-center">
            <Image
              src="/images/vju-logo.png"
              alt="Logo VJU"
              width={48}
              height={48}
              className="size-11 shrink-0 rounded-full bg-white p-0.5 object-contain ring-1 ring-slate-200 sm:size-12"
            />
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="break-words text-base font-bold tracking-tight text-slate-900 sm:truncate sm:text-xl">
                  Xin chào, {user.fullName || user.email}
                </h1>
                <StatusBadge status={user.status || "ACTIVE"} />
                {user.studentCode && <Badge tone="primary">{user.studentCode}</Badge>}
              </div>
              <p className="mt-1 text-xs leading-relaxed text-slate-600">
                {nextStep?.text ?? "Đang tải…"}
              </p>
            </div>
          </div>
          {nextStep && (
            <div className="flex w-full shrink-0 flex-wrap items-center gap-2 sm:w-auto">
              {nextStep.href !== "/clubs" && (
                <Link href="/clubs" className="inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-lg border border-primary/35 bg-accent px-3.5 text-xs font-bold text-primary transition-colors hover:bg-primary/15 sm:flex-none">
                  <Compass size={14} /> Điền đơn ứng tuyển
                </Link>
              )}
              <Link href={nextStep.href} className="group relative inline-flex h-9 flex-1 items-center justify-center gap-2 overflow-hidden rounded-lg border border-primary-on-dark/30 bg-primary px-4 text-xs font-bold text-primary-foreground ring-1 ring-inset ring-white/15 transition-colors hover:bg-primary-hover sm:flex-none">
                <VjuButtonOrnament variant="pill" tone="onPrimary" />
                <span className="relative z-10 inline-flex items-center gap-2">{nextStep.action} <ArrowRight size={14} /></span>
              </Link>
            </div>
          )}
        </section>

        <StatSummaryStrip
          items={[
            {
              label: "CLB đang tham gia",
              value: memberships.isPending ? "—" : activeClubs.length,
              href: "/memberships",
            },
            {
              label: "Đơn chờ xét duyệt",
              value: applications.isPending ? "—" : pendingApps.length,
              valueClassName: "text-primary",
              href: "/applications",
            },
            {
              label: "Việc cần thực hiện",
              value: tasks.isPending ? "—" : openTasks.length,
              href: "/schedule",
            },
            {
              label: "Sự kiện sắp tới",
              value: calendar.isPending && publicEvents.isPending ? "—" : events.length,
              valueClassName: "text-slate-900",
              href: "/events",
            },
          ]}
        />

        <DashboardLatestNotifications
          notifications={notifList}
          loading={notifications.isPending}
          unreadCount={unread}
          markAllReadPending={markAllRead.isPending}
          onMarkAllRead={() => markAllRead.mutate()}
          onMarkOneRead={(id) => markOneRead.mutate(id)}
        />

        <UpcomingInterviewsBanner applications={myApps} nowMs={now} />

        <div className="grid gap-5 @4xl:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
          <div className="min-w-0 space-y-5">
            {myApps.length > 0 && (
              <DashboardSectionPanel
                icon={<ClipboardList size={15} />}
                title="Đơn đăng ký của tôi"
                href="/applications"
                linkLabel="Tất cả đơn"
              >
                <ul className="divide-y divide-slate-100">
                  {myApps.slice(0, 5).map((app) => (
                    <li key={app.id} className="flex flex-wrap items-center justify-between gap-2.5 py-3 sm:gap-4">
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold text-slate-900">{app.clubName}</p>
                        <p className="mt-0.5 text-xs text-slate-500">
                          Nộp ngày {formatDay(app.createdAt)}
                          {app.reviewedAt && ` · Xét ngày ${formatDay(app.reviewedAt)}`}
                        </p>
                      </div>
                      <div className="flex shrink-0 items-center gap-2">
                        <StatusBadge status={app.status} />
                        {app.status === "PENDING" && (
                          <button
                            type="button"
                            onClick={() => confirmCancel(app)}
                            disabled={cancel.isPending}
                            className="rounded-md px-2 py-1 text-[11px] font-semibold text-rose-700 hover:bg-rose-50 disabled:opacity-50"
                          >
                            Huỷ đơn
                          </button>
                        )}
                      </div>
                    </li>
                  ))}
                </ul>
                {cancel.isError && (
                  <p role="alert" className="mt-2 text-xs text-rose-700">
                    {describeError(cancel.error)}
                  </p>
                )}
              </DashboardSectionPanel>
            )}

            {activeClubs.length === 0 && !memberships.isPending ? (
              <DashboardSectionPanel
                icon={<Compass size={15} />}
                title="Câu lạc bộ gợi ý cho bạn"
                href="/clubs"
                linkLabel="Xem tất cả"
              >
                {suggestedClubs.length === 0 ? (
                  <DashboardEmptyHint>
                    {publicClubs.isPending ? "Đang tải…" : "Hiện chưa có câu lạc bộ nào đang nhận thành viên."}
                  </DashboardEmptyHint>
                ) : (
                  <ul className="divide-y divide-slate-100">
                    {suggestedClubs.map((club) => {
                      const media = mediaCatalog.data?.clubs[clubSlugFromCode(club.code)];
                      return (
                        <li
                          key={club.id}
                          className="flex flex-col items-start justify-between gap-2.5 py-3 sm:flex-row sm:items-center sm:gap-4"
                        >
                          <div className="flex min-w-0 items-center gap-3">
                            <ClubAvatar
                              name={club.name}
                              code={club.code}
                              logoUrl={club.logoUrl}
                              fallbackUrl={media?.logo}
                              size="sm"
                            />
                            <div className="min-w-0">
                              <p className="truncate text-sm font-semibold text-slate-900">{club.name}</p>
                              <p className="mt-0.5 line-clamp-1 text-xs text-slate-500">
                                {club.activityField || club.description || club.code}
                              </p>
                            </div>
                          </div>
                          <Link
                            href={`/clubs?clubId=${club.id}`}
                            className="w-full shrink-0 rounded-lg border border-primary/30 px-3 py-1.5 text-center text-[11px] font-bold text-primary hover:bg-primary/5 sm:w-auto"
                          >
                            Xem & nộp đơn
                          </Link>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </DashboardSectionPanel>
            ) : (
              <DashboardSectionPanel
                icon={<UsersRound size={15} />}
                title="Câu lạc bộ của tôi"
                href="/memberships"
                linkLabel="Chi tiết"
              >
                <ul className="divide-y divide-slate-100">
                  {myClubs.map((m) => {
                    const media = mediaCatalog.data?.clubs[clubSlugFromCode(m.clubCode)];
                    return (
                      <li key={m.id} className="flex items-center justify-between gap-2.5 py-3 sm:gap-4">
                        <div className="flex min-w-0 flex-1 items-center gap-3">
                          <ClubAvatar name={m.clubName} code={m.clubCode} fallbackUrl={media?.logo} size="sm" />
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-semibold text-slate-900">{m.clubName}</p>
                            <p className="mt-0.5 truncate text-xs text-slate-500">
                              {m.departments.length
                                ? `Ban: ${m.departments.map((d) => d.name).join(", ")}`
                                : "Chưa thuộc ban nào"}
                              {m.joinedAt && ` · Tham gia ${formatDay(m.joinedAt)}`}
                            </p>
                          </div>
                        </div>
                        <div className="shrink-0">
                          <StatusBadge status={m.status} />
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </DashboardSectionPanel>
            )}

            {openTasks.length > 0 && (
              <DashboardSectionPanel
                icon={<ClipboardCheck size={15} />}
                title="Việc được giao cho tôi"
                href="/schedule"
                linkLabel="Xem tất cả"
              >
                <ul className="divide-y divide-slate-100">
                  {openTasks.slice(0, 5).map((task) => (
                    <li key={task.id} className="py-3">
                      <div className="flex min-w-0 items-center justify-between gap-4">
                        <p className="min-w-0 flex-1 truncate text-sm font-semibold text-slate-900">{task.title}</p>
                        <div className="flex shrink-0 items-center gap-1.5">
                          <StatusBadge status={task.status} />
                          {task.overdue && <StatusBadge status="OVERDUE" />}
                        </div>
                      </div>
                      <p className="mt-0.5 text-xs text-slate-500">
                        {task.clubName} · Hạn {formatDateTime(task.deadline)}
                      </p>
                      <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-slate-100">
                        <div
                          className="h-full rounded-full bg-primary"
                          style={{ width: `${task.progressPercent}%` }}
                        />
                      </div>
                    </li>
                  ))}
                </ul>
              </DashboardSectionPanel>
            )}
          </div>

          <StudentDashboardSidebar
            events={events}
            eventsLoading={calendar.isPending || publicEvents.isPending}
          />
        </div>
      </div>
    </div>
  );
}
