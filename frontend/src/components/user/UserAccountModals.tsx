"use client";

import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { Check, Copy, KeyRound, Plus, Sparkles, Trash2, UserPlus } from "lucide-react";
import { apiModel, Club, Role, User } from "@/lib/api";
import { useCriticalActionOtp } from "@/hooks/useCriticalActionOtp";
import { Otp2FaChallengeModal } from "@/components/auth/Otp2FaChallengeModal";
import { ModalShell } from "@/components/shared/Overlays";
import { EMPTY_ROLE_DRAFT, RoleDraft, RolePicker, toAssignment } from "@/components/shared/RolePicker";
import { describeError } from "@/components/shared/ListPage";
import { Button } from "@/components/ui/button";
import { FormField, Input } from "@/components/ui/input";
import { CreateUserFormValues, EMPTY_CREATE_USER_FORM } from "@/forms/user/user-form";

function generateTempPassword(length = 12): string {
  const upper = "ABCDEFGHJKLMNPQRSTUVWXYZ";
  const lower = "abcdefghijkmnpqrstuvwxyz";
  const digits = "23456789";
  const all = upper + lower + digits + "@#$%";
  const bytes = new Uint32Array(length);
  if (typeof window !== "undefined" && window.crypto?.getRandomValues) {
    window.crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < length; i += 1) bytes[i] = Math.floor(Math.random() * 10000);
  }
  const chars = [
    upper[bytes[0] % upper.length],
    lower[bytes[1] % lower.length],
    digits[bytes[2] % digits.length],
  ];
  for (let i = 3; i < length; i += 1) chars.push(all[bytes[i] % all.length]);
  return chars.join("");
}

function Checkbox({
  checked,
  onChange,
  label,
}: {
  checked: boolean;
  onChange: (value: boolean) => void;
  label: string;
}) {
  return (
    <label className="flex items-start gap-2 text-sm">
      <input
        type="checkbox"
        className="mt-0.5 size-4 accent-primary"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
      />
      <span>{label}</span>
    </label>
  );
}

export function CreateUserModal({
  open,
  onClose,
  canAssign,
  roles,
  clubs,
  googleDomains,
  onSuccess,
}: {
  open: boolean;
  onClose: () => void;
  canAssign: boolean;
  roles: Role[];
  clubs: Club[];
  googleDomains: string[];
  onSuccess: (user: User, forceChange: boolean) => void;
}) {
  const [form, setForm] = useState<CreateUserFormValues>(EMPTY_CREATE_USER_FORM);
  const [forceChange, setForceChange] = useState(true);
  const [roleDrafts, setRoleDrafts] = useState<RoleDraft[]>(canAssign ? [EMPTY_ROLE_DRAFT] : []);
  const roleOtp = useCriticalActionOtp("ROLE_CHANGE");

  const isGoogleEmail = (email: string) =>
    googleDomains.some((d) => email.trim().toLowerCase().endsWith(`@${d.toLowerCase()}`));
  const googleAccount = isGoogleEmail(form.email);
  const studentNeedsSchoolEmail =
    googleDomains.length > 0 && !!form.studentCode.trim() && !!form.email && !googleAccount;

  const pendingRoles = roleDrafts.map((d) => toAssignment(d, roles));
  const rolesIncomplete = pendingRoles.some((r) => r === null);

  const create = useMutation({
    mutationFn: () => {
      const rolesPayload = pendingRoles.filter((r) => r !== null);
      const body = {
        email: form.email,
        fullName: form.fullName,
        password: googleAccount ? undefined : form.password,
        studentCode: form.studentCode || undefined,
        phone: form.phone || undefined,
        requiresPasswordChange: googleAccount ? false : forceChange,
        roles: rolesPayload,
      };
      return rolesPayload.length > 0
        ? roleOtp.runWithOtp((otp) => apiModel.createUser(body, otp))
        : apiModel.createUser(body);
    },
    onSuccess: (user) => {
      onSuccess(user, forceChange);
      setForm(EMPTY_CREATE_USER_FORM);
      setRoleDrafts(canAssign ? [EMPTY_ROLE_DRAFT] : []);
      setForceChange(true);
      onClose();
    },
  });

  const set = (key: keyof CreateUserFormValues) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm((f) => ({ ...f, [key]: e.target.value }));

  return (
    <>
    <ModalShell
      open={open}
      onClose={onClose}
      title="Tạo tài khoản mới"
      icon={<UserPlus />}
      onSubmit={() => create.mutate()}
      submitLabel="Tạo tài khoản"
      submitLoading={create.isPending}
      submitDisabled={
        !form.email ||
        !form.fullName ||
        (!googleAccount && form.password.length < 8) ||
        studentNeedsSchoolEmail ||
        rolesIncomplete
      }
    >
      <FormField label="Email" required>
        <Input
          type="email"
          maxLength={320}
          autoComplete="off"
          value={form.email}
          onChange={set("email")}
          placeholder={googleDomains[0] ? `masv@${googleDomains[0]}` : "sinhvien@vju.ac.vn"}
        />
      </FormField>
      <FormField label="Họ và tên" required>
        <Input maxLength={200} value={form.fullName} onChange={set("fullName")} placeholder="Nguyễn Văn A" />
      </FormField>
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField label="Mã sinh viên">
          <Input maxLength={50} value={form.studentCode} onChange={set("studentCode")} placeholder="22110001" />
        </FormField>
        <FormField label="Điện thoại">
          <Input type="tel" maxLength={32} value={form.phone} onChange={set("phone")} placeholder="0901234567" />
        </FormField>
      </div>
      {studentNeedsSchoolEmail && (
        <p className="text-xs text-destructive">
          Tài khoản sinh viên (có mã sinh viên) phải dùng email @{googleDomains[0]}.
        </p>
      )}
      {googleAccount ? (
        <p className="rounded-lg border border-primary/20 bg-primary/5 px-3 py-2.5 text-xs leading-5">
          Sinh viên này sẽ đăng nhập bằng <b>tài khoản Google của trường</b> ({form.email.trim()}), không
          cần mật khẩu. Chỉ cần báo cho sinh viên vào trang đăng nhập và bấm &quot;Đăng nhập bằng
          Google&quot;.
        </p>
      ) : (
        <>
          <FormField
            label="Mật khẩu ban đầu"
            required
            hint="Tối thiểu 8 ký tự. Gửi cho người dùng qua kênh riêng."
          >
            <Input type="text" minLength={8} maxLength={72} autoComplete="new-password" value={form.password} onChange={set("password")} />
          </FormField>
          <Checkbox
            checked={forceChange}
            onChange={setForceChange}
            label="Bắt buộc người dùng đổi mật khẩu ở lần đăng nhập đầu (khuyến nghị)"
          />
        </>
      )}
      {canAssign && (
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <p className="text-sm font-bold">
              <span>Vai trò & Phạm vi</span>
              <span className="ml-1 text-[11px] font-normal text-muted-foreground">(Tuỳ chọn)</span>
            </p>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setRoleDrafts((d) => [...d, EMPTY_ROLE_DRAFT])}
            >
              <Plus size={14} /> Thêm vai trò
            </Button>
          </div>
          {roleDrafts.length === 0 && (
            <p className="text-xs text-muted-foreground">
              Chưa gán vai trò: tài khoản sẽ là tài khoản sinh viên mặc định cho tới khi được bổ nhiệm.
            </p>
          )}
          {roleDrafts.map((draft, index) => (
            <RolePicker
              key={index}
              value={draft}
              roles={roles}
              clubs={clubs}
              onChange={(value) => setRoleDrafts((d) => d.map((x, i) => (i === index ? value : x)))}
              onRemove={() => setRoleDrafts((d) => d.filter((_, i) => i !== index))}
            />
          ))}
          <p className="text-xs text-muted-foreground">
            Bạn chỉ gán được vai trò gồm các quyền mà chính bạn đang có.
          </p>
        </div>
      )}
      {create.error && <p className="text-xs text-destructive">{describeError(create.error)}</p>}
    </ModalShell>
    <Otp2FaChallengeModal {...roleOtp.otpModalProps} />
    </>
  );
}

export function ResetUserPasswordModal({
  user,
  onClose,
  onSuccess,
}: {
  user: User | null;
  onClose: () => void;
  onSuccess: (user: User) => void;
}) {
  const [newPassword, setNewPassword] = useState("");
  const [resetForceChange, setResetForceChange] = useState(true);
  const [issuedPassword, setIssuedPassword] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const handleClose = () => {
    setNewPassword("");
    setResetForceChange(true);
    setIssuedPassword(null);
    setCopied(false);
    onClose();
  };

  const handleCopy = async (value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard API unavailable
    }
  };

  const reset = useMutation({
    mutationFn: () => apiModel.resetPassword(user!.id, newPassword, resetForceChange),
    onSuccess: () => {
      if (user) onSuccess(user);
      setIssuedPassword(newPassword);
      setNewPassword("");
    },
  });

  return (
    <ModalShell
      open={!!user}
      onClose={handleClose}
      title="Đặt lại mật khẩu"
      icon={<KeyRound />}
      size="sm"
      onSubmit={issuedPassword ? undefined : () => reset.mutate()}
      submitLabel={issuedPassword ? undefined : "Đặt lại"}
      submitLoading={reset.isPending}
      submitDisabled={newPassword.length < 8}
    >
      <p className="text-sm">
        Tài khoản: <b>{user?.email}</b>
      </p>
      {issuedPassword ? (
        <div className="space-y-3 rounded-xl border border-primary/25 bg-accent/60 p-3.5 text-xs">
          <p className="font-bold text-primary">Đã cấp mật khẩu tạm thành công</p>
          <div className="flex items-center justify-between gap-2 rounded-lg border border-border bg-card px-3 py-2">
            <code className="select-all font-mono text-sm font-bold text-foreground" data-no-i18n="true">
              {issuedPassword}
            </code>
            <Button type="button" variant="outline" size="sm" onClick={() => handleCopy(issuedPassword)}>
              {copied ? <Check size={13} /> : <Copy size={13} />}
              {copied ? "Đã chép" : "Sao chép"}
            </Button>
          </div>
          <p className="leading-relaxed text-muted-foreground">
            Mật khẩu tạm chỉ hiển thị <b>một lần duy nhất</b>. Hệ thống không lưu mật khẩu dạng rõ và người dùng sẽ được yêu cầu đổi lại mật khẩu sau khi đăng nhập.
          </p>
        </div>
      ) : (
        <>
          <FormField label="Mật khẩu mới" required hint="Mọi phiên đăng nhập hiện có của người này sẽ bị đăng xuất.">
            <div className="flex gap-2">
              <Input
                type="text"
                minLength={8}
                maxLength={72}
                autoComplete="new-password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Nhập hoặc sinh mật khẩu tạm"
              />
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="shrink-0"
                onClick={() => setNewPassword(generateTempPassword())}
              >
                <Sparkles size={13} /> Sinh ngẫu nhiên
              </Button>
            </div>
          </FormField>
          <Checkbox
            checked={resetForceChange}
            onChange={setResetForceChange}
            label="Bắt buộc đổi lại mật khẩu ở lần đăng nhập tiếp theo"
          />
          {reset.error && <p className="text-xs text-destructive">{describeError(reset.error)}</p>}
        </>
      )}
    </ModalShell>
  );
}

export function DeleteUserAccountModal({
  user,
  onClose,
  onSuccess,
}: {
  user: User | null;
  onClose: () => void;
  onSuccess: (user: User) => void;
}) {
  const [forceAnonymize, setForceAnonymize] = useState(false);

  const deleteAccount = useMutation({
    mutationFn: ({ target, anonymize }: { target: User; anonymize?: boolean }) =>
      apiModel.deleteUser(target.id, anonymize),
    onSuccess: (_, { target }) => {
      setForceAnonymize(false);
      onSuccess(target);
      onClose();
    },
  });

  return (
    <ModalShell
      open={!!user}
      onClose={onClose}
      title="Xoá hoặc Ẩn danh dữ liệu tài khoản"
      icon={<Trash2 />}
      size="sm"
      submitDanger
      submitLabel="Xác nhận thực hiện"
      submitLoading={deleteAccount.isPending}
      onSubmit={() =>
        user && deleteAccount.mutate({ target: user, anonymize: forceAnonymize ? true : undefined })
      }
    >
      {user && (
        <div className="space-y-3 text-sm">
          <p>
            Tài khoản mục tiêu: <b>{user.fullName || user.email}</b> ({user.email})
          </p>
          <div className="rounded-lg border border-border bg-muted/40 p-3 text-xs leading-5 text-muted-foreground">
            <p className="font-semibold text-foreground">Chính sách bảo toàn lịch sử hệ thống:</p>
            <ul className="mt-1 list-disc space-y-1 pl-4">
              <li>
                Nếu tài khoản <b>chưa phát sinh dữ liệu nghiệp vụ</b>, hệ thống xoá vật lý hoàn toàn bản ghi.
              </li>
              <li>
                Nếu tài khoản <b>đã có lịch sử</b> (đơn tuyển, thành viên, sự kiện, điểm danh, công việc, tài liệu hoặc nhật ký), hệ thống tự động <b>ẩn danh thông tin cá nhân</b>, thu hồi quyền/phiên đăng nhập và giữ nguyên 100% lịch sử CLB.
              </li>
            </ul>
          </div>
          <Checkbox
            checked={forceAnonymize}
            onChange={setForceAnonymize}
            label="Buộc ẩn danh thông tin cá nhân thay vì xoá hoàn toàn ngay cả khi tài khoản chưa phát sinh lịch sử"
          />
          {deleteAccount.error && <p className="text-xs text-destructive">{describeError(deleteAccount.error)}</p>}
        </div>
      )}
    </ModalShell>
  );
}
