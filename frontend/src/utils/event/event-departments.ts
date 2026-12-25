import type { Department } from "@/lib/api";

type DepartmentPermissions = {
  canClubWide: (key: string, clubId: string) => boolean;
  canInDepartment: (key: string, clubId: string, departmentId?: string) => boolean;
};

/** Departments an officer may file an event under. Department officers cannot file club-wide events. */
export function eventDepartmentScope(
  session: DepartmentPermissions,
  key: "event.create" | "event.update",
  clubId: string,
  departments: Department[],
): { allowClubWide: boolean; departments: Department[] } {
  const own = departments.filter((d) => session.canInDepartment(key, clubId, d.id));
  // No rights in this club at all (Youth Union working across clubs): leave the choice to the server.
  if (session.canClubWide(key, clubId) || own.length === 0) return { allowClubWide: true, departments };
  return { allowClubWide: false, departments: own };
}
