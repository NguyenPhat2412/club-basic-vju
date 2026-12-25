"use client";

import { useState } from "react";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CalendarClock, Search, Trash2, UsersRound } from "lucide-react";
import { apiModel, type Role } from "@/lib/api";
import { qk } from "@/lib/api/query-keys";
import { formatDay } from "@/lib/utils";
import { useSession } from "@/hooks/useSession";
import { useCriticalActionOtp } from "@/hooks/useCriticalActionOtp";
import { Otp2FaChallengeModal } from "@/components/auth/Otp2FaChallengeModal";
import { DataTable } from "@/components/shared/DataTable";
import { describeError } from "@/components/shared/ListPage";
import { ModalShell } from "@/components/shared/Overlays";
import { Pagination } from "@/components/shared/Pagination";
import { roleLabel, scopeLabel } from "@/components/shared/RolePicker";
import { EmptyState, ErrorState, LoadingRows } from "@/components/shared/States";
import { TableRowActions, UserIdentityCell } from "@/components/shared/TableRowActions";
import { Badge, StatusBadge } from "@/components/ui/badge";
import { FormField, Input, Select } from "@/components/ui/input";
import { toast } from "@/components/ui/toast";
import type { RoleHolder, RoleHolderFilter } from "@/types/access/access.types";
import { endOfDayIso, toDayInput } from "@/utils/access/role-term";

const FILTERS: Record<RoleHolderFilter, string> = {
  EXPIRING: "Hết hạn trong 30 ngày",
  NO_TWO_FACTOR: "Cán bộ chưa bật 2FA",
  INACTIVE_ACCOUNT: "Tài khoản bị khoá còn giữ quyền",
};

export function RoleHoldersPanel({ roles }: { roles: Role[] }) {
  const session = useSession();
  const queryClient = useQueryClient();
  const otp = useCriticalActionOtp("ROLE_CHANGE");
  const [search, setSearch] = useState("");
  const [roleId, setRoleId] = useState("");
  const [filter, setFilter] = useState<RoleHolderFilter | "">("");
  const [offset, setOffset] = useState(0);
  const [limit, setLimit] = useState(20);
  const [editing, setEditing] = useState<{ holder: RoleHolder; day: string } | null>(null);
  const [revoking, setRevoking] = useState<RoleHolder | null>(null);

  const query = useQuery({
    queryKey: qk.roleHolders(search, roleId, filter, offset, limit),
    queryFn: () => apiModel.roleHolders({ search, roleId, filter, offset, limit }),
    placeholderData: keepPreviousData,
  });
  const done = (message: string) => {
    toast.success(message);
    setEditing(null);
    setRevoking(null);
    void queryClient.invalidateQueries({ queryKey: qk.roleHolders() });
    void queryClient.invalidateQueries({ queryKey: qk.userRoles() });
  };
  const changeTerm = useMutation({
    mutationFn: ({ holder, day }: { holder: RoleHolder; day: string }) =>
      otp.runWithOtp((code) => apiModel.changeRoleTerm(holder.userId, holder.assignmentId, endOfDayIso(day) ?? null, code)),
    onSuccess: () => done("Đã cập nhật thời hạn vai trò."),
  });
  const revoke = useMutation({
    mutationFn: (holder: RoleHolder) => otp.runWithOtp((code) => apiModel.revokeRole(holder.userId, holder.assignmentId, code)),
    onSuccess: () => {
      setOffset(0);
      done("Đã thu hồi vai trò.");
    },
  });

  const canAssign = session.hasGlobal("permission.assign");
  const canRevoke = session.hasGlobal("permission.revoke");
  const data = query.data;
  const unitOf = (h: RoleHolder) => [h.departmentName, h.clubCode].filter(Boolean).join(" · ") || scopeLabel(h.scope);

  return (
    <>
      <div className="flex shrink-0 flex-wrap items-center gap-1.5">
        <Input value={search} maxLength={200} aria-label="Tìm người giữ vai trò" placeholder="Tìm tên, email, MSSV…" className="h-8 w-full text-xs sm:w-56"
          onChange={(e) => { setSearch(e.target.value); setOffset(0); }} />
        <Select aria-label="Lọc theo vai trò" value={roleId} className="h-8 text-xs sm:w-56" onChange={(e) => { setRoleId(e.target.value); setOffset(0); }}>
          <option value="">Mọi vai trò quản lý</option>
          {roles.map((r) => <option key={r.id} value={r.id}>{roleLabel(r)}</option>)}
        </Select>
        <Select aria-label="Lọc rủi ro" value={filter} className="h-8 text-xs sm:w-60" onChange={(e) => { setFilter(e.target.value as RoleHolderFilter | ""); setOffset(0); }}>
          <option value="">Tất cả người giữ vai trò</option>
          {Object.entries(FILTERS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </Select>
      </div>

      {query.isPending ? (
        <LoadingRows />
      ) : query.isError ? (
        <ErrorState message={describeError(query.error)} onRetry={() => query.refetch()} />
      ) : !data?.items.length ? (
        <EmptyState icon={search ? <Search /> : <UsersRound />} title="Không có ai khớp bộ lọc" />
      ) : (
        <div className="flex min-h-0 flex-1 flex-col">
          <DataTable
            ariaLabel="Người giữ vai trò"
            rows={data.items}
            rowKey={(h) => h.assignmentId}
            columns={[
              { key: "user", header: "Người giữ", render: (h) => <><UserIdentityCell name={h.fullName} subtitle={h.email} />{h.accountStatus !== "ACTIVE" && <StatusBadge status={h.accountStatus} />}</> },
              { key: "role", header: "Vai trò", className: "whitespace-nowrap", render: (h) => <span className="font-semibold">{roleLabel(h)}</span> },
              { key: "unit", header: "Đơn vị", render: (h) => <span>{unitOf(h)}</span> },
              { key: "2fa", header: "2FA", render: (h) => <Badge tone={h.twoFactorEnabled ? "success" : "pending"}>{h.twoFactorEnabled ? "Đã bật" : "Chưa bật"}</Badge> },
              { key: "granted", header: "Được giao", className: "whitespace-nowrap", render: (h) => <span title={h.grantedByName ?? undefined}>{formatDay(h.grantedAt)}</span> },
              { key: "expires", header: "Hết hạn", className: "whitespace-nowrap", render: (h) => <span>{h.expiresAt ? formatDay(h.expiresAt) : "Không thời hạn"}</span> },
              {
                key: "actions",
                header: "",
                render: (h) => {
                  const own = h.userId === session.user?.id;
                  const actions = [
                    ...(canAssign && !own && h.roleCode !== "SYSTEM_ADMIN"
                      ? [{ icon: <CalendarClock />, label: "Đổi thời hạn", onClick: () => { changeTerm.reset(); setEditing({ holder: h, day: toDayInput(h.expiresAt) }); } }]
                      : []),
                    ...(canRevoke && !own ? [{ icon: <Trash2 />, label: "Thu hồi vai trò", danger: true, onClick: () => { revoke.reset(); setRevoking(h); } }] : []),
                  ];
                  return actions.length ? <TableRowActions actions={actions} /> : null;
                },
              },
            ]}
          />
          <Pagination offset={offset} limit={limit} total={data.total} onOffset={setOffset} onLimit={(next) => { setLimit(next); setOffset(0); }} />
        </div>
      )}

      <ModalShell open={!!editing} onClose={() => setEditing(null)} title="Đổi thời hạn vai trò" icon={<CalendarClock />} size="sm"
        onSubmit={() => editing && changeTerm.mutate(editing)} submitLoading={changeTerm.isPending}>
        {editing && (
          <>
            <p className="text-sm"><b data-no-i18n="true">{editing.holder.fullName}</b> · {roleLabel(editing.holder)} · {unitOf(editing.holder)}</p>
            <FormField label="Hết hạn vào cuối ngày" optional>
              <Input type="date" min={toDayInput(new Date())} value={editing.day} onChange={(e) => setEditing({ ...editing, day: e.target.value })} />
            </FormField>
            <p className="text-xs text-muted-foreground">Để trống nếu không giới hạn thời gian.</p>
            {changeTerm.error && <p role="alert" className="text-xs text-destructive">{describeError(changeTerm.error)}</p>}
          </>
        )}
      </ModalShell>
      <ModalShell open={!!revoking} onClose={() => setRevoking(null)} title="Thu hồi vai trò" size="sm" submitDanger submitLabel="Thu hồi vai trò"
        onSubmit={() => revoking && revoke.mutate(revoking)} submitLoading={revoke.isPending}>
        {revoking && <p className="text-sm"><b data-no-i18n="true">{revoking.fullName}</b> sẽ mất ngay quyền của vai trò <b>{roleLabel(revoking)}</b> ({unitOf(revoking)}).</p>}
        {revoke.error && <p role="alert" className="text-xs text-destructive">{describeError(revoke.error)}</p>}
      </ModalShell>
      <Otp2FaChallengeModal {...otp.otpModalProps} />
    </>
  );
}
