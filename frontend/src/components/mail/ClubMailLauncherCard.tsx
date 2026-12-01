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
    <section className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3.5 shadow-2xs sm:px-5">
      <div className="flex min-w-0 items-start gap-3">
        <div className="flex size-9 shrink-0 items-center justify-center rounded-lg border border-primary/20 bg-rose-50 text-primary">
          <Mail size={16} />
        </div>
        <div className="min-w-0">
          <h4 className="text-xs font-bold uppercase tracking-wider text-slate-900">
            Trung tâm Email &amp; Mẫu thư CLB
          </h4>
          <p className="mt-0.5 text-xs text-slate-500">
            Tùy biến 9 mẫu email (mời phỏng vấn, trúng tuyển, sự kiện, chứng nhận…), cấu hình SMTP/Reply-To
            {contactEmail ? ` (${contactEmail})` : ""} và xem nhật ký gửi thư trong trang chuyên biệt.
          </p>
        </div>
      </div>
      <Link href={`/clubs/${encodeURIComponent(clubId)}/mail`} className="shrink-0">
        <Button type="button" size="sm" variant="outline" className="h-8 border-primary/30 text-primary hover:bg-rose-50">
          Mở quản lý Email CLB
          <ArrowRight size={13} />
        </Button>
      </Link>
    </section>
  );
}
