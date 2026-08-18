import { Injectable } from "@nestjs/common";
import { PrismaService } from "../prisma/prisma.service";
import { VisibilityContextService } from "../common/visibility-context.service";
import type { ActivityType } from "../common/domain-types";
import type { AuthenticatedUser } from "../auth/auth.types";

@Injectable()
export class ActivitiesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly visibility: VisibilityContextService
  ) {}

  /** Fire-and-forget audit trail entry, mirroring app-context.tsx's logActivity(). */
  async log(actorId: string, action: string, target: string, type: ActivityType) {
    return this.prisma.activityItem.create({ data: { actorId, action, target, type } });
  }

  /** Scoped to activity by people the caller can see, newest first. */
  async findAllVisibleTo(actor: AuthenticatedUser, take = 50) {
    const viewableIds = await this.visibility.viewableIdsFor(actor);
    return this.prisma.activityItem.findMany({
      where: { actorId: { in: [...viewableIds] } },
      orderBy: { createdAt: "desc" },
      take,
    });
  }
}
