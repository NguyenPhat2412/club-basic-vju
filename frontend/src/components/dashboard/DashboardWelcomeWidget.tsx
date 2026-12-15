import Image from "next/image";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Badge, StatusBadge } from "@/components/ui/badge";
import { User } from "@/lib/api";
import { DashboardWidget } from "./dashboard-preferences";

export function buildDashboardWelcomeWidget(user: User, canManageClubs: boolean): DashboardWidget {
  return {
    id: "welcome",
    label: "Lời chào",
    content: (
      <section className="flex flex-col justify-between gap-4 rounded-xl border border-slate-200 bg-white p-4 shadow-2xs sm:flex-row sm:items-center sm:p-5">
        <div className="flex min-w-0 items-center gap-3.5">
          <Image
            src="/images/vju-logo.png"
            alt="Logo VJU"
            width={48}
            height={48}
            className="size-12 shrink-0 rounded-full bg-white p-0.5 object-contain ring-1 ring-slate-200"
          />
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[10px] font-bold uppercase tracking-wider text-primary">
                BẢNG ĐIỀU KHIỂN TRUNG TÂM · VJU CLUBHUB
              </span>
              <StatusBadge status={user.status || "ACTIVE"} />
              {user.studentCode && <Badge tone="primary">{user.studentCode}</Badge>}
            </div>
            <h1 className="mt-1 line-clamp-2 wrap-break-word text-lg font-bold tracking-tight text-slate-900 sm:text-xl">
              Xin chào, {user.fullName || user.email}
            </h1>
          </div>
        </div>
        {canManageClubs && (
          <Link
            href="/management?tab=clubs"
            className="inline-flex h-9 w-full shrink-0 items-center justify-center gap-1.5 rounded-lg bg-primary px-4 text-xs font-bold text-primary-foreground transition-opacity hover:opacity-90 sm:w-auto"
          >
            Không gian CLB <ArrowRight size={13} />
          </Link>
        )}
      </section>
    ),
  };
}
