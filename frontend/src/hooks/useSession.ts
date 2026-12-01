"use client";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { qk } from "@/lib/api/query-keys";
import { apiModel, EffectivePermission } from "@/lib/api";

export const CLUB_MANAGEMENT_KEYS = [
  "club.create", "club.update", "club.active", "club.inactive", "club.facebook.manage",
  "application.view", "application.view_detail", "application.review", "application.approve", "application.reject",
  "application.manage_form", "application.update", "application.delete",
  "member.view_detail", "member.add", "member.update", "member.remove",
  "department.create", "department.update", "department.activate", "department.inactive",
  "department.member.add", "department.member.remove",
  "document.upload", "document.update", "document.delete", "document.restore",
  "event.create", "event.update", "event.attendance", "event.attendance_edit",
  "task.create", "task.update", "task.verify",
  "finance.manage", "poll.create",
  "chat.summarize",
  "notification.send",
  "permission.view", "permission.assign", "permission.revoke",
];

export const CLUB_WORKSPACE_KEYS = [
  "club.view", "club.update", "club.active", "club.inactive", "club.facebook.view", "club.facebook.manage",
  "application.create", "application.view", "application.view_detail", "application.review", "application.approve", "application.reject",
  "application.manage_form", "application.update",
  "member.view", "member.view_detail", "member.add", "member.update", "member.remove",
  "department.view", "department.create", "department.update", "department.activate", "department.inactive",
  "department.member.view", "department.member.add", "department.member.remove",
  "document.view", "document.upload", "document.update", "document.delete", "document.restore",
  "event.view", "event.create", "event.update", "event.attendance", "event.attendance_edit",
  "task.view", "task.create", "task.update", "task.verify",
  "finance.view", "finance.manage", "poll.view", "poll.create", "poll.vote",
  "chat.view", "chat.send", "chat.summarize",
  "notification.send",
  "permission.view", "permission.assign", "permission.revoke",
];

export function useSession() {
  const queryClient = useQueryClient();
  const me = useQuery({
    queryKey: qk.me(),
    queryFn: async () => {
      const user = await apiModel.me();
      queryClient.setQueryData(qk.optionalMe(), user);
      return user;
    },
    staleTime: 60_000,
  });
  const mustChangePassword = !!me.data?.requiresPasswordChange;
  const userId = me.data?.id ?? null;
  const permissions = useQuery({
    queryKey: qk.me("permissions", userId),
    queryFn: async () => {
      const perms = await apiModel.effectivePermissions();
      queryClient.setQueryData(qk.optionalMe("permissions", userId), perms);
      return perms;
    },
    enabled: me.isSuccess && !!userId && !mustChangePassword,
    staleTime: 60_000,
  });
  const list = permissions.data ?? [];
  return {
    user: me.data,
    mustChangePassword,
    permissions: list,
    ready: me.isSuccess && (mustChangePassword || permissions.isSuccess),
    settled: me.isSuccess || me.isError,
    can: (key: string) => list.some((p) => p.permissionKey === key),
    hasGlobal: (key: string) => list.some((p) => p.permissionKey === key && p.scope === "GLOBAL"),
    canInClub: (key: string, clubId: string) => hasClubPermission(list, key, clubId),
    canClubWide: (key: string, clubId: string) => hasClubWidePermission(list, key, clubId),
    canInDepartment: (key: string, clubId: string, departmentId?: string) =>
      hasDepartmentPermission(list, key, clubId, departmentId),
    clubsWith: (keys: string[]) => clubIdsWith(list, keys),
    departmentsWith: (keys: string[], clubId: string) => departmentIdsWith(list, keys, clubId),
  };
}

export function hasClubPermission(list: EffectivePermission[], key: string, clubId: string) {
  return list.some((p) => p.permissionKey === key && (p.scope === "GLOBAL" || p.clubId === clubId));
}

export function hasClubWidePermission(list: EffectivePermission[], key: string, clubId: string) {
  return list.some((p) => p.permissionKey === key && (p.scope === "GLOBAL" || (p.scope === "CLUB" && p.clubId === clubId)));
}

export function hasDepartmentPermission(list: EffectivePermission[], key: string, clubId: string, departmentId?: string) {
  return list.some(
    (p) =>
      p.permissionKey === key &&
      (p.scope === "GLOBAL" ||
        (p.scope === "CLUB" && p.clubId === clubId) ||
        (departmentId ? p.clubId === clubId && p.departmentId === departmentId : p.clubId === clubId))
  );
}

export function clubIdsWith(list: EffectivePermission[], keys: string[]) {
  const relevant = list.filter((p) => keys.includes(p.permissionKey));
  return {
    global: relevant.some((p) => p.scope === "GLOBAL"),
    ids: new Set(relevant.map((p) => p.clubId).filter((id): id is string => !!id)),
  };
}

export function departmentIdsWith(list: EffectivePermission[], keys: string[], clubId: string) {
  const relevant = list.filter((p) => keys.includes(p.permissionKey));
  const all = relevant.some((p) => p.scope === "GLOBAL" || (p.scope === "CLUB" && p.clubId === clubId));
  const ids = new Set(relevant.filter((p) => p.clubId === clubId && p.departmentId).map((p) => p.departmentId!));
  return { all, ids };
}
