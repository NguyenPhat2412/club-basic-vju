"use client";

import Link from "next/link";
import { VjuButtonOrnament } from "@/components/shared/VjuButtonOrnament";
import {
  ArrowRight,
  Calendar,
  ClipboardCheck,
  ClipboardList,
  Clock,
  MapPin,
} from "lucide-react";
import { ClubMediaCatalog, clubSlugFromCode } from "@/lib/media";
import { ClubAvatar } from "@/components/shared/ClubMedia";
import { Badge, StatusBadge } from "@/components/ui/badge";
import { formatDateTime, formatDay } from "@/lib/utils";
import {
  ApplicationSummary,
  ClubItem,
  Membership,
  TaskItem,
} from "@/types";
import type { StudentUpcomingEvent } from "./StudentDashboardSidebar";

interface DashboardActivitySectionProps {
  activeFeedTab: "applications" | "tasks" | "clubs";
  setActiveFeedTab: (tab: "applications" | "tasks" | "clubs") => void;
  canReviewApps: boolean;
  relevantApps: ApplicationSummary[];
  relevantAppsTotal: number;
  tasksList: TaskItem[];
  myClubList: Membership[];
  allClubs: ClubItem[];
  mediaCatalog?: ClubMediaCatalog;
  upcomingEvents: StudentUpcomingEvent[];
}

export function DashboardActivitySection({
  activeFeedTab,
  setActiveFeedTab,
  canReviewApps,
  relevantApps,
  relevantAppsTotal,
  tasksList,
  myClubList,
  allClubs,
  mediaCatalog,
  upcomingEvents,
}: DashboardActivitySectionProps) {
  return (
    <section className="grid grid-cols-1 gap-4 @4xl:grid-cols-[minmax(0,1.35fr)_minmax(0,0.95fr)]">
      <div className="flex min-w-0 flex-col rounded-xl border border-border bg-card">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-4 py-3 sm:px-5">
          <div className="flex w-full min-w-0 flex-wrap items-center gap-1 rounded-lg bg-secondary/70 p-1 sm:w-auto">
            <button
              type="button"
              onClick={() => setActiveFeedTab("applications")}
              className={`flex-1 whitespace-nowrap rounded-md px-2.5 py-1 text-[11.5px] font-semibold transition-colors sm:flex-initial sm:text-xs ${
                activeFeedTab === "applications"
                  ? "bg-card text-foreground shadow-2xs"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              {canReviewApps ? "Đơn ứng tuyển CLB" : "Đơn đăng ký của tôi"} ({relevantAppsTotal})
            </button>
            <button
              type="button"
              onClick={() => setActiveFeedTab("tasks")}
              className={`flex-1 whitespace-nowrap rounded-md px-2.5 py-1 text-[11.5px] font-semibold transition-colors sm:flex-initial sm:text-xs ${
                activeFeedTab === "tasks"
                  ? "bg-card text-foreground shadow-2xs"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              Công việc ({tasksList.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveFeedTab("clubs")}
              className={`flex-1 whitespace-nowrap rounded-md px-2.5 py-1 text-[11.5px] font-semibold transition-colors sm:flex-initial sm:text-xs ${
                activeFeedTab === "clubs"
                  ? "bg-card text-foreground shadow-2xs"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              Câu lạc bộ ({allClubs.length || myClubList.length})
            </button>
          </div>

          <Link
            href={
              activeFeedTab === "applications"
                ? canReviewApps
                  ? "/management?tab=applications"
                  : "/applications"
                : activeFeedTab === "tasks"
                  ? "/schedule"
                  : canReviewApps
                    ? "/management?tab=clubs"
                    : "/clubs"
            }
            className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
          >
            Mở trang đầy đủ <ArrowRight size={13} />
          </Link>
        </div>

        <div className="flex-1 p-4 sm:p-5">
          {activeFeedTab === "applications" && (
            <>
              {relevantApps.length === 0 ? (
                <div className="py-10 text-center">
                  <ClipboardList className="mx-auto size-8 text-muted-foreground/60" />
                  <p className="mt-2 text-xs font-semibold text-foreground">Chưa có hồ sơ ứng tuyển nào</p>
                  <p className="mt-1 text-[11px] text-muted-foreground">
                    Bạn có thể khám phá các câu lạc bộ và nộp đơn đăng ký trực tuyến.
                  </p>
                  <Link
                    href="/clubs"
                    className="group relative mt-3 inline-flex items-center gap-1.5 overflow-hidden rounded-lg border border-primary-on-dark/30 bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground ring-1 ring-inset ring-white/15 transition-colors hover:bg-primary-hover"
                  >
                    <VjuButtonOrnament variant="pill" tone="onPrimary" />
                    <span className="relative z-10">Khám phá CLB</span>
                  </Link>
                </div>
              ) : (
                <div className="divide-y divide-border">
                  {relevantApps.slice(0, 6).map((app) => (
                    <div
                      key={app.id}
                      className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[13px] font-semibold text-foreground">{app.clubName}</p>
                        <p className="mt-0.5 text-xs text-muted-foreground">
                          <span className="font-semibold text-slate-700">{app.clubCode}</span>
                          {app.preferredDepartmentName && (
                            <>
                              <span aria-hidden="true" className="mx-1.5 text-slate-300">·</span>
                              <span className="font-medium text-slate-700">NV1: {app.preferredDepartmentName}</span>
                            </>
                          )}
                          {app.facultyMajor && (
                            <>
                              <span aria-hidden="true" className="mx-1.5 text-slate-300">·</span>
                              {app.facultyMajor}
                            </>
                          )}
                          <span aria-hidden="true" className="mx-1.5 text-slate-300">·</span>
                          Nộp lúc {formatDateTime(app.createdAt)}
                          {typeof app.attachmentCount === "number" && app.attachmentCount > 0
                            ? ` · ${app.attachmentCount} tệp`
                            : ""}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <StatusBadge status={app.status} />
                        <Link
                          href={
                            canReviewApps
                              ? `/management?clubId=${app.clubId}&tab=applications`
                              : "/applications"
                          }
                          className="rounded-lg border border-border px-2.5 py-1 text-[11px] font-semibold hover:bg-muted"
                        >
                          Xem
                        </Link>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </>
          )}

          {activeFeedTab === "tasks" && (
            <>
              {tasksList.length === 0 ? (
                <div className="py-10 text-center">
                  <ClipboardCheck className="mx-auto size-8 text-muted-foreground/60" />
                  <p className="mt-2 text-xs font-semibold text-foreground">Bạn chưa có công việc nào được giao</p>
                  <p className="mt-1 text-[11px] text-muted-foreground">
                    Các nhiệm vụ từ Ban chủ nhiệm CLB sẽ xuất hiện tại đây.
                  </p>
                </div>
              ) : (
                <div className="divide-y divide-border">
                  {tasksList.slice(0, 6).map((task) => (
                    <div
                      key={task.id}
                      className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="truncate text-xs font-bold text-foreground">{task.title}</span>
                          <StatusBadge status={task.priority} />
                          <StatusBadge status={task.status} />
                          {task.overdue && <StatusBadge status="OVERDUE" />}
                        </div>
                        <p className="mt-1 text-[11px] text-muted-foreground">
                          {task.clubName} {task.departmentName ? `· ${task.departmentName}` : ""} · Hạn:{" "}
                          {formatDay(task.deadline)}
                        </p>
                      </div>
                      <div className="flex items-center gap-3">
                        <div className="w-24">
                          <div className="flex justify-between text-[10px] font-bold">
                            <span className="text-muted-foreground">Tiến độ</span>
                            <span className="text-primary tabular-nums">{task.progressPercent}%</span>
                          </div>
                          <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-secondary">
                            <div
                              className="h-full rounded-full bg-primary"
                              style={{ width: `${task.progressPercent}%` }}
                            />
                          </div>
                        </div>
                        <Link
                          href="/schedule"
                          className="rounded-lg border border-border px-2.5 py-1 text-[11px] font-semibold hover:bg-muted"
                        >
                          Cập nhật
                        </Link>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </>
          )}

          {activeFeedTab === "clubs" && (
            <div className="space-y-3">
              {myClubList.length > 0 && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-secondary/50 px-3 py-2 text-xs">
                  <span className="text-muted-foreground">
                    Đang tham gia <strong className="text-foreground">{myClubList.length}</strong> câu lạc bộ trên tổng số{" "}
                    <strong className="text-foreground">{allClubs.length || myClubList.length}</strong> CLB toàn trường.
                  </span>
                  <div className="flex items-center gap-3">
                    <Link href="/memberships" className="font-semibold text-primary hover:underline">
                      CLB đang tham gia ({myClubList.length})
                    </Link>
                    {canReviewApps && (
                      <Link href="/management?tab=clubs" className="font-semibold text-primary hover:underline">
                        Quản lý toàn bộ CLB
                      </Link>
                    )}
                  </div>
                </div>
              )}

              <div className="grid gap-3 sm:grid-cols-2">
                {(allClubs.length > 0 ? allClubs : myClubList).slice(0, 6).map((item) => {
                  const isMembershipItem = "clubId" in item;
                  const clubId = isMembershipItem ? item.clubId : item.id;
                  const clubName = isMembershipItem ? item.clubName : item.name;
                  const clubCode = isMembershipItem ? item.clubCode : item.code;
                  const logoUrl = isMembershipItem ? undefined : item.logoUrl;
                  const matchedMembership = isMembershipItem
                    ? item
                    : myClubList.find((m) => m.clubId === item.id || m.clubCode === item.code);
                  const media = mediaCatalog?.clubs[clubSlugFromCode(clubCode)];
                  const status = item.status;
                  const targetHref = canReviewApps
                    ? `/management?clubId=${clubId}&tab=overview`
                    : matchedMembership
                      ? "/memberships"
                      : `/clubs?clubId=${clubId}`;

                  return (
                    <Link
                      key={item.id}
                      href={targetHref}
                      className="flex min-w-0 flex-col justify-between rounded-xl border border-border bg-background/60 p-3.5 transition-colors hover:border-primary/40 hover:bg-card"
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex min-w-0 items-center gap-2">
                            <ClubAvatar name={clubName} code={clubCode} logoUrl={logoUrl} fallbackUrl={media?.logo} size="sm" />
                            <Badge tone="primary">{clubCode}</Badge>
                            {matchedMembership && <Badge tone="success" dot={false}>Đã tham gia</Badge>}
                          </div>
                          <StatusBadge status={status} />
                        </div>
                        <p className="mt-2 truncate text-xs font-bold text-foreground">{clubName}</p>
                        {matchedMembership && matchedMembership.departments?.length > 0 ? (
                          <p className="mt-1 truncate text-[11px] text-muted-foreground">
                            Ban: {matchedMembership.departments.map((d) => d.name).join(", ")}
                          </p>
                        ) : !isMembershipItem && item.activityField ? (
                          <p className="mt-1 truncate text-[11px] text-muted-foreground">Lĩnh vực: {item.activityField}</p>
                        ) : null}
                      </div>
                    </Link>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>

      <div className="min-w-0 rounded-xl border border-border bg-card p-4 sm:p-5">
        <div className="flex items-center justify-between gap-2 border-b border-border pb-3">
          <div className="flex items-center gap-2">
            <span className="grid size-7 place-items-center rounded-lg bg-primary/10 text-primary">
              <Calendar size={15} />
            </span>
            <h2 className="text-xs font-bold uppercase tracking-wider text-foreground">Sự kiện sắp diễn ra</h2>
          </div>
          <Link href="/events" className="text-[11px] font-semibold text-primary hover:underline">Sự kiện & CTV</Link>
        </div>
        {upcomingEvents.length === 0 ? (
          <p className="py-8 text-center text-xs text-muted-foreground">Chưa có sự kiện nào sắp diễn ra.</p>
        ) : (
          <div className="mt-3 divide-y divide-border">
            {upcomingEvents.map((ev) => (
              <Link
                key={ev.id}
                href="/events"
                className="block rounded-lg py-2.5 transition-colors first:pt-0 last:pb-0 hover:bg-secondary/40"
              >
                <div className="flex items-start justify-between gap-2">
                  <p className="line-clamp-2 text-xs font-bold text-foreground">{ev.title}</p>
                  <div className="flex shrink-0 items-center gap-1.5">
                    {ev.mine && <Badge tone="success">Trong lịch</Badge>}
                    {ev.status && <StatusBadge status={ev.status} />}
                  </div>
                </div>
                <p className="mt-0.5 text-[11px] font-medium text-primary">{ev.clubName}</p>
                <div className="mt-1 flex flex-wrap items-center gap-3 text-[11px] text-muted-foreground">
                  <span className="inline-flex items-center gap-1"><Clock size={11} /> {formatDateTime(ev.startTime)}</span>
                  {ev.location && <span className="inline-flex items-center gap-1"><MapPin size={11} /> {ev.location}</span>}
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
