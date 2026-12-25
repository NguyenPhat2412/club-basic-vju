"use client";

import Link from "next/link";
import { ArrowRight, Mail } from "lucide-react";
import { Button } from "@/components/ui/button";

export function ClubMailLauncherCard({
  clubId,
  contactEmail,
}: {
  clubId: string;
  contactEmail?: string | null;
}) {
  return (
    <section className="flex flex-wrap items-center justify-between gap-2.5 rounded-xl border border-slate-200 bg-white px-4 py-2.5 shadow-2xs sm:px-5">
      <div className="flex min-w-0 items-center gap-2.5">
        <div className="flex size-8 shrink-0 items-center justify-center rounded-lg border border-primary/20 bg-rose-50 text-primary">
          <Mail size={15} />
        </div>
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <h4 className="text-xs font-bold uppercase tracking-wider text-slate-900">
            Email &amp; Mẫu thư CLB
          </h4>
          {contactEmail && (
            <span className="truncate font-mono text-[11px] text-slate-500">{contactEmail}</span>
          )}
        </div>
      </div>
      <Link href={`/clubs/${encodeURIComponent(clubId)}/mail`} className="shrink-0">
        <Button type="button" size="sm" variant="outline" className="h-8 border-primary/30 text-primary hover:bg-rose-50">
          Quản lý Email
          <ArrowRight size={13} />
        </Button>
      </Link>
    </section>
  );
}
