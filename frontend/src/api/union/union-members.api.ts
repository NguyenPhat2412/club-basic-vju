import { api, cleanParams } from "@/lib/api/client";
import type { UnionMember, UnionMemberImportResult, UnionMemberList, UnionMemberRow } from "@/types/union/union-member.types";

export const unionMembersApi = {
  unionMembers: (query: {
    search?: string;
    cohort?: string;
    branch?: string;
    bookStatus?: string;
    offset: number;
    limit: number;
  }) =>
    api<UnionMemberList>(
      `/union-members?${cleanParams({
        search: query.search?.trim() || undefined,
        cohort: query.cohort || undefined,
        branch: query.branch || undefined,
        bookStatus: query.bookStatus || undefined,
        offset: query.offset,
        limit: query.limit,
      })}`,
    ),

  saveUnionMembers: (rows: UnionMemberRow[]) =>
    api<UnionMemberImportResult>("/union-members/import", { method: "POST", body: JSON.stringify({ rows }) }),

  deleteUnionMember: (id: string) => api<void>(`/union-members/${id}`, { method: "DELETE" }),

  /** null when the signed-in student is not in the book (204). */
  myUnionMember: async () => (await api<UnionMember | undefined>("/users/me/union-member")) ?? null,
};
