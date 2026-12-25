"use client";

import { useQuery } from "@tanstack/react-query";
import { apiModel } from "@/lib/api";
import { qk } from "@/lib/api/query-keys";
import { useSession } from "@/hooks/useSession";
import { isYouthUnion } from "@/lib/club/youth-union";
import { eventApprovalRights } from "@/utils/access/event-approval";

/** Mirrors EventApprovalServiceImpl: who approves, and whose events they may open without another approver. */
export function useCanApproveEvents() {
  const session = useSession();
  const publicClubs = useQuery({
    queryKey: qk.dashboard("public-clubs"),
    queryFn: () => apiModel.publicClubs("", "", 0, 100),
    enabled: session.ready,
  });
  return eventApprovalRights(session.permissions, publicClubs.data?.items.find((c) => isYouthUnion(c))?.id);
}
