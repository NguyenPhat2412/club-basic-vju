"use client";

import { useMemo } from "react";
import { useInfiniteQuery } from "@tanstack/react-query";
import { describeError } from "@/components/shared/ListPage";
import type { TaskCandidatePageState } from "@/components/task/TaskAssigneePicker";
import { apiModel } from "@/lib/api";
import { qk } from "@/lib/api/query-keys";
import { buildTaskAssigneeCandidates } from "@/forms/task/task-form";

const MEMBER_PAGE_SIZE = 50;

export function useTaskAssigneeCandidates({
  clubId,
  departmentId,
  eventId,
  enabled,
  canAssignCtv,
}: {
  clubId: string;
  departmentId: string;
  eventId: string;
  enabled: boolean;
  canAssignCtv: boolean;
}) {
  const memberCandidates = useInfiniteQuery({
    queryKey: qk.clubMembers(clubId, "ACTIVE-task-candidates", departmentId),
    queryFn: ({ pageParam }) =>
      apiModel.clubMemberships(clubId, "ACTIVE", pageParam, MEMBER_PAGE_SIZE, {
        departmentId: departmentId || undefined,
      }),
    initialPageParam: 0,
    getNextPageParam: (lastPage) => {
      const nextOffset = lastPage.offset + lastPage.items.length;
      return nextOffset < lastPage.total ? nextOffset : undefined;
    },
    enabled: !!clubId && enabled,
  });
  const eventRegistrations = useInfiniteQuery({
    queryKey: qk.eventRegistrations(eventId, "for-task-candidates"),
    queryFn: ({ pageParam }) => apiModel.eventRegistrations(eventId, pageParam, 100),
    initialPageParam: 0,
    getNextPageParam: (lastPage) => {
      const nextOffset = lastPage.offset + lastPage.items.length;
      return nextOffset < lastPage.total ? nextOffset : undefined;
    },
    enabled: !!eventId && canAssignCtv && enabled,
  });

  const members = useMemo(
    () => memberCandidates.data?.pages.flatMap((page) => page.items) ?? [],
    [memberCandidates.data?.pages],
  );
  const registrations = useMemo(
    () => eventRegistrations.data?.pages.flatMap((page) => page.items) ?? [],
    [eventRegistrations.data?.pages],
  );

  return {
    candidates: buildTaskAssigneeCandidates(members, eventId, registrations),
    membersPage: {
      hasMore: Boolean(memberCandidates.hasNextPage),
      loading: memberCandidates.isPending || memberCandidates.isFetchingNextPage,
      error: memberCandidates.isError ? describeError(memberCandidates.error) : undefined,
      onLoadMore: () => { void memberCandidates.fetchNextPage(); },
    } satisfies TaskCandidatePageState,
    ctvPage: canAssignCtv && eventId
      ? {
          hasMore: Boolean(eventRegistrations.hasNextPage),
          loading: eventRegistrations.isPending || eventRegistrations.isFetchingNextPage,
          error: eventRegistrations.isError ? describeError(eventRegistrations.error) : undefined,
          onLoadMore: () => { void eventRegistrations.fetchNextPage(); },
        } satisfies TaskCandidatePageState
      : undefined,
  };
}
