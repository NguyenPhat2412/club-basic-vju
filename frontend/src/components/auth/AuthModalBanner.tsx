"use client";

import Image from "next/image";
import { X } from "lucide-react";
import type { AuthModalMode } from "@/forms/auth/auth-form";

export function AuthModalBanner({
  mode,
  onClose,
}: {
  mode: AuthModalMode;
  onClose: () => void;
}) {
  const title =
    mode === "login"
      ? "Đăng nhập VJU ClubHub"
      : mode === "forgot"
        ? "Đặt lại mật khẩu"
        : "Tạo tài khoản ClubHub";

  const subtitle =
    mode === "forgot"
      ? "Nhập email đã đăng ký để nhận mã OTP khôi phục"
      : "Trường Đại học Việt Nhật · ĐHQGHN";

  return (
    <div className="relative">
      <div aria-hidden="true" className="vju-seigaiha-bar relative h-1.5 w-full shrink-0" />
      <button
        type="button"
        onClick={onClose}
        aria-label="Đóng cửa sổ"
        className="absolute right-3.5 top-4 grid size-8 place-items-center rounded-lg border border-slate-200 bg-white text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900"
      >
        <X size={16} />
      </button>

      <div className="flex flex-col items-center px-6 pt-6 text-center">
        <Image
          src="/images/vju-logo.png"
          alt="Logo Trường Đại học Việt Nhật (VJU)"
          width={48}
          height={48}
          className="size-12 rounded-full bg-white p-1 object-contain shadow-xs ring-1 ring-slate-200"
        />
        <h2
          id="auth-modal-title"
          className="mt-3 text-xl font-extrabold tracking-tight text-slate-900"
        >
          {title}
        </h2>
        <p className="mt-1 text-xs font-medium text-slate-500">{subtitle}</p>
      </div>
    </div>
  );
}
