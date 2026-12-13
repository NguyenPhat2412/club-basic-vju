import { getRegistrationCountdown } from "@/forms/event/event-form";
import { formatDateTime } from "@/lib/utils";

export function EventRegistrationDeadline({
  deadline,
  eventStatus,
  nowMs,
}: {
  deadline?: string | null;
  eventStatus: string;
  nowMs: number;
}) {
  const countdown = eventStatus === "OPEN_REGISTRATION" ? getRegistrationCountdown(deadline, nowMs) : null;
  return (
    <div>
      <p className="font-mono text-xs">{formatDateTime(deadline ?? undefined)}</p>
      {countdown && <p className="mt-0.5 text-[10px] text-muted-foreground">{countdown}</p>}
    </div>
  );
}
