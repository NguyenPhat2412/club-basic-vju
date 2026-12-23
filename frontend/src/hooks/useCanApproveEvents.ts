"use client";

import { useQuery } from "@tanstack/react-query";
import { apiModel } from "@/lib/api";
import { qk } from "@/lib/api/query-keys";
import { useSession } from "@/hooks/useSession";
import { isYouthUnion } from "@/lib/club/youth-union";

/** Mirrors EventApprovalServiceImpl.isApprover: Youth Union officers or global managers open events directly.
 * Heads of Youth Union departments hold these permissions for their department only, so they cannot approve. */
export function useCanApproveEvents(): boolean {
  const session = useSession();
  const publicClubs = useQuery({
    queryKey: qk.dashboard("public-clubs"),
    queryFn: () => apiModel.publicClubs("", "", 0, 100),
    enabled: session.ready,
  });
  if (["event.update", "club.update", "user.view"].some((k) => session.hasGlobal(k))) return true;
  const dtnClubId = publicClubs.data?.items.find((c) => isYouthUnion(c))?.id;
  return Boolean(dtnClubId) && ["event.update", "event.create", "club.update"].some((k) => session.canClubWide(k, dtnClubId!));
}
