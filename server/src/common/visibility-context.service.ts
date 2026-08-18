import { Injectable } from "@nestjs/common";
import { PrismaService } from "../prisma/prisma.service";
import { getViewableEmployeeIds, canManageTeamWork } from "./visibility";
import type { VisibilityEmployee, VisibilityTeam, WorkVisibility } from "./domain-types";
import type { AuthenticatedUser } from "../auth/auth.types";

/**
 * Shared helper around the pure visibility.ts port: fetches the minimal
 * employee/team rows needed to answer "what can this caller see/manage" and
 * caches nothing across requests (every call is a fresh, correct read) —
 * used by every module that needs to scope a query or gate a write by the
 * reporting hierarchy, so this logic lives in exactly one place.
 */
@Injectable()
export class VisibilityContextService {
  constructor(private readonly prisma: PrismaService) {}

  private async loadAll(): Promise<{ employees: VisibilityEmployee[]; teams: VisibilityTeam[] }> {
    const [employees, teams] = await Promise.all([
      this.prisma.employee.findMany({
        select: { id: true, role: true, teamId: true, reportingManagerId: true, workVisibility: true },
      }),
      this.prisma.team.findMany({ select: { id: true, headId: true, leadId: true } }),
    ]);
    return {
      employees: employees.map((e) => ({ ...e, workVisibility: e.workVisibility as unknown as WorkVisibility })),
      teams,
    };
  }

  private toViewer(actor: AuthenticatedUser, employees: VisibilityEmployee[]): VisibilityEmployee {
    const row = employees.find((e) => e.id === actor.id);
    return (
      row ?? {
        id: actor.id,
        role: actor.role,
        teamId: actor.teamId,
        reportingManagerId: null,
        workVisibility: actor.workVisibility,
      }
    );
  }

  /** Every employee id `actor` is allowed to see the work/records of. */
  async viewableIdsFor(actor: AuthenticatedUser): Promise<Set<string>> {
    const { employees, teams } = await this.loadAll();
    return getViewableEmployeeIds(this.toViewer(actor, employees), employees, teams);
  }

  /** Can `actor` verify / request rework / review the work belonging to `targetEmployeeId`? */
  async canManageTeamWorkOf(actor: AuthenticatedUser, targetEmployeeId: string): Promise<boolean> {
    const { employees, teams } = await this.loadAll();
    const target = employees.find((e) => e.id === targetEmployeeId) ?? null;
    return canManageTeamWork(this.toViewer(actor, employees), target, teams);
  }
}
