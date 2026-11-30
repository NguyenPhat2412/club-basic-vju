export type ServerHealthState = "online" | "maintenance" | "offline";

type HealthListener = () => void;

const UNAVAILABLE_STATUSES = new Set([502, 503, 504]);

let currentState: ServerHealthState = "online";
let incidentSeq = 0;
const listeners = new Set<HealthListener>();

function emitChange() {
  for (const listener of listeners) {
    listener();
  }
}

export function isServerUnavailableStatus(status: number): boolean {
  return UNAVAILABLE_STATUSES.has(status);
}

export function isServerUnavailableError(error: unknown): boolean {
  if (!error) return false;
  if (typeof error === "object" && "name" in error && (error as { name?: string }).name === "AbortError") {
    return false;
  }
  if (error instanceof TypeError) return true;
  if (typeof error === "object" && "status" in error) {
    const status = Number((error as { status?: unknown }).status);
    return isServerUnavailableStatus(status);
  }
  return false;
}

export function reportServerUnavailable(
  forced?: "maintenance" | "offline",
  reopen = false,
): void {
  const next: ServerHealthState =
    forced ?? (typeof navigator !== "undefined" && navigator.onLine === false ? "offline" : "maintenance");
  const changed = currentState !== next || reopen;
  if (currentState === "online" || reopen) {
    incidentSeq += 1;
  }
  currentState = next;
  if (changed) emitChange();
}

export function reportServerRecovered(): void {
  if (currentState === "online") return;
  currentState = "online";
  emitChange();
}

export function getServerHealthSnapshot(): { state: ServerHealthState; incidentSeq: number } {
  return { state: currentState, incidentSeq };
}

export function getServerHealthState(): ServerHealthState {
  return currentState;
}

export function getServerHealthIncidentSeq(): number {
  return incidentSeq;
}

export function subscribeServerHealth(listener: HealthListener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function resetServerHealthForTest(): void {
  currentState = "online";
  incidentSeq = 0;
  listeners.clear();
}
