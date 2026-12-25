import type { EffectivePermission } from "@/types/access/access.types";

const OWN_EVENT_KEYS = ["event.create", "event.update"];

export function eventApprovalRights(permissions: EffectivePermission[], youthUnionId?: string) {
  const holds = (key: string, test: (p: EffectivePermission) => boolean) => permissions.some((p) => p.permissionKey === key && test(p));
  const isGlobal = holds("event.approve", (p) => p.scope === "GLOBAL");
  const canApprove = isGlobal || holds("event.approve", (p) => p.scope === "CLUB" && !!youthUnionId && p.clubId === youthUnionId);
  /** Running a club, even one department of it, rules out approving its events. Global approvers are exempt. */
  const runsClub = (clubId: string) => !isGlobal && OWN_EVENT_KEYS.some((key) => holds(key, (p) => p.scope !== "GLOBAL" && p.clubId === clubId));
  const canApproveFor = (clubId: string) => canApprove && !runsClub(clubId);
  return {
    canApprove,
    canApproveFor,
    canOpenDirectly: (clubId: string) =>
      clubId === youthUnionId
        ? canApprove || OWN_EVENT_KEYS.some((key) => holds(key, (p) => p.scope === "GLOBAL" || (p.scope === "CLUB" && p.clubId === clubId)))
        : canApproveFor(clubId),
  };
}
