import { BadRequestException, Inject, Injectable, NotFoundException } from "@nestjs/common";
import * as bcrypt from "bcryptjs";
import { randomToken } from "@zerosweep/security-sdk";
import { PRISMA, type PrismaClientLike } from "../../prisma/prisma.module";
import { AuditService } from "../audit/audit.service";

/* eslint-disable @typescript-eslint/no-explicit-any */

export interface UpdatePlatformUserInput {
  name?: string;
  email?: string;
  isPlatformAdmin?: boolean;
}

const USER_STATUSES = ["PENDING", "ACTIVE", "SUSPENDED", "DEACTIVATED"] as const;

/**
 * Platform-admin user management (the admin Users screen).
 *
 * The platform admin sees every account's safe metadata and can suspend,
 * block, reactivate, edit or delete an account. The rules mirror the
 * self-service account deletion (users.service.ts): deletion is a
 * tombstone, never a row removal, so audit history and organization
 * records keep pointing at a real (if anonymized) user.
 *
 * Safety guards, all enforced here rather than in the UI:
 * - an admin can never suspend, block, delete or demote THEMSELVES;
 * - the last active platform admin can never lose access, so the
 *   deployment can never lock itself out of its own admin plane;
 * - a sole organization OWNER cannot be deleted (the organization would
 *   be left ownerless) — transfer ownership or delete the org first;
 * - suspend, block and delete revoke every live session immediately
 *   (the JWT guard re-checks session liveness on every request), and
 *   login already refuses SUSPENDED / DEACTIVATED accounts;
 * - every change and its audit row commit in one transaction.
 */
@Injectable()
export class PlatformUsersService {
  constructor(
    @Inject(PRISMA) private readonly prisma: PrismaClientLike,
    private readonly audit: AuditService,
  ) {}

  private inTransaction<T>(fn: (db: any) => Promise<T>): Promise<T> {
    const root = this.prisma as any;
    return typeof root.$transaction === "function" ? root.$transaction(fn) : fn(root);
  }

  /** Safe projection: metadata only, never the password hash (§104). */
  private project(user: any, extra: Record<string, unknown> = {}): Record<string, unknown> {
    const memberships = (user.memberships ?? []) as Array<any>;
    return {
      id: user.id, name: user.name, email: user.email,
      status: user.status, isActive: user.isActive,
      isPlatformAdmin: user.isPlatformAdmin === true,
      emailVerified: Boolean(user.emailVerifiedAt),
      createdAt: user.createdAt, lastLoginAt: user.lastLoginAt ?? null,
      deletedAt: user.deletedAt ?? null,
      organizations: memberships.map((m) => ({
        id: m.organizationId, name: m.organization?.name ?? null,
        role: m.role, status: m.status,
      })),
      ...extra,
    };
  }

  private membershipSelect = {
    memberships: {
      orderBy: { createdAt: "asc" },
      select: { organizationId: true, role: true, status: true, organization: { select: { name: true } } },
    },
  };

  async listUsers(query: { search?: string; status?: string }): Promise<{ items: any[]; total: number }> {
    const where: Record<string, unknown> = {};
    const search = query.search?.trim();
    if (search) {
      where.OR = [
        { name: { contains: search, mode: "insensitive" } },
        { email: { contains: search, mode: "insensitive" } },
      ];
    }
    if (query.status && (USER_STATUSES as readonly string[]).includes(query.status)) {
      where.status = query.status;
    }
    const [rows, total] = await Promise.all([
      (this.prisma as any).user.findMany({
        where, orderBy: { createdAt: "desc" }, take: 200,
        select: {
          id: true, name: true, email: true, status: true, isActive: true,
          isPlatformAdmin: true, emailVerifiedAt: true, createdAt: true,
          lastLoginAt: true, deletedAt: true, ...this.membershipSelect,
        },
      }),
      (this.prisma as any).user.count({ where }),
    ]);
    return { items: rows.map((u: any) => this.project(u)), total };
  }

  async getUser(userId: string): Promise<any> {
    const user = await (this.prisma as any).user.findUnique({
      where: { id: userId },
      select: {
        id: true, name: true, email: true, status: true, isActive: true,
        isPlatformAdmin: true, emailVerifiedAt: true, createdAt: true,
        lastLoginAt: true, deletedAt: true, termsAcceptedAt: true, termsVersion: true,
        ...this.membershipSelect,
      },
    });
    if (!user) throw new NotFoundException("User not found.");
    const activeSessions = await (this.prisma as any).userSession.count({
      where: { userId, revokedAt: null },
    });
    return this.project(user, {
      termsAcceptedAt: user.termsAcceptedAt ?? null,
      termsVersion: user.termsVersion ?? null,
      activeSessions,
    });
  }

  private async loadTarget(userId: string): Promise<any> {
    const user = await (this.prisma as any).user.findUnique({ where: { id: userId } });
    if (!user) throw new NotFoundException("User not found.");
    if (user.deletedAt) throw new BadRequestException("This account is already deleted.");
    return user;
  }

  /** Refuse anything that would leave the deployment with no platform admin. */
  private async guardLastPlatformAdmin(target: any): Promise<void> {
    if (!target.isPlatformAdmin) return;
    const admins = await (this.prisma as any).user.count({
      where: { isPlatformAdmin: true, deletedAt: null, status: "ACTIVE" },
    });
    if (admins <= 1) {
      throw new BadRequestException(
        "This is the last active platform admin. Make another user a platform admin first, so the deployment never locks itself out.",
      );
    }
  }

  private guardNotSelf(actorId: string, target: any, verb: string): void {
    if (actorId === target.id) {
      throw new BadRequestException(`You cannot ${verb} your own account. Ask another platform admin.`);
    }
  }

  private async setStatus(
    actorId: string, userId: string, to: string, action: string, verb: string,
  ): Promise<any> {
    const target = await this.loadTarget(userId);
    this.guardNotSelf(actorId, target, verb);
    if (to !== "ACTIVE") await this.guardLastPlatformAdmin(target);
    if (target.status === to) {
      throw new BadRequestException(`This account is already ${to.toLowerCase()}.`);
    }
    const now = new Date();
    return this.inTransaction(async (db) => {
      const updated = await db.user.update({
        where: { id: userId },
        data: { status: to, ...(to === "ACTIVE" ? { isActive: true } : {}) },
        select: {
          id: true, name: true, email: true, status: true, isActive: true,
          isPlatformAdmin: true, emailVerifiedAt: true, createdAt: true,
          lastLoginAt: true, deletedAt: true, ...this.membershipSelect,
        },
      });
      if (to !== "ACTIVE") {
        // Kill live sessions now; the JWT guard re-checks liveness per request.
        await db.userSession.updateMany({ where: { userId, revokedAt: null }, data: { revokedAt: now } });
      }
      await this.audit.record(
        { actorId, action, resourceType: "User", resourceId: userId, metadata: { from: target.status, to } },
        db,
      );
      return this.project(updated);
    });
  }

  suspend(actorId: string, userId: string): Promise<any> {
    return this.setStatus(actorId, userId, "SUSPENDED", "USER_SUSPENDED", "suspend");
  }

  block(actorId: string, userId: string): Promise<any> {
    return this.setStatus(actorId, userId, "DEACTIVATED", "USER_BLOCKED", "block");
  }

  reactivate(actorId: string, userId: string): Promise<any> {
    return this.setStatus(actorId, userId, "ACTIVE", "USER_REACTIVATED", "reactivate");
  }

  async update(actorId: string, userId: string, input: UpdatePlatformUserInput): Promise<any> {
    const target = await this.loadTarget(userId);
    const data: Record<string, unknown> = {};
    const changed: string[] = [];

    if (input.name !== undefined && input.name !== target.name) {
      data.name = input.name;
      changed.push("name");
    }
    if (input.email !== undefined) {
      const email = input.email.trim();
      const normalizedEmail = email.toLowerCase();
      if (normalizedEmail !== target.normalizedEmail) {
        const clash = await (this.prisma as any).user.findFirst({
          where: { normalizedEmail, id: { not: userId } }, select: { id: true },
        });
        if (clash) throw new BadRequestException("Another account already uses that email address.");
        data.email = email;
        data.normalizedEmail = normalizedEmail;
        // A new address is unverified until its owner proves it.
        data.emailVerifiedAt = null;
        changed.push("email");
      }
    }
    if (input.isPlatformAdmin !== undefined && input.isPlatformAdmin !== target.isPlatformAdmin) {
      if (!input.isPlatformAdmin) {
        this.guardNotSelf(actorId, target, "remove platform admin from");
        await this.guardLastPlatformAdmin(target);
      }
      data.isPlatformAdmin = input.isPlatformAdmin;
      changed.push("isPlatformAdmin");
    }
    if (changed.length === 0) throw new BadRequestException("Nothing to change.");

    const now = new Date();
    return this.inTransaction(async (db) => {
      const updated = await db.user.update({
        where: { id: userId }, data,
        select: {
          id: true, name: true, email: true, status: true, isActive: true,
          isPlatformAdmin: true, emailVerifiedAt: true, createdAt: true,
          lastLoginAt: true, deletedAt: true, ...this.membershipSelect,
        },
      });
      // Identity or privilege changed: old sessions must not carry it.
      if (changed.includes("email") || changed.includes("isPlatformAdmin")) {
        await db.userSession.updateMany({ where: { userId, revokedAt: null }, data: { revokedAt: now } });
      }
      await this.audit.record(
        {
          actorId, action: "USER_UPDATED", resourceType: "User", resourceId: userId,
          metadata: { changed, ...(changed.includes("isPlatformAdmin") ? { isPlatformAdmin: input.isPlatformAdmin } : {}) },
        },
        db,
      );
      return this.project(updated);
    });
  }

  async deleteUser(actorId: string, userId: string): Promise<any> {
    const target = await this.loadTarget(userId);
    this.guardNotSelf(actorId, target, "delete");
    await this.guardLastPlatformAdmin(target);

    const memberships = await (this.prisma as any).membership.findMany({
      where: { userId, status: "ACTIVE" },
    });
    for (const m of memberships as Array<{ organizationId: string; role: string }>) {
      if (m.role !== "OWNER") continue;
      const activeOwners = await (this.prisma as any).membership.count({
        where: { organizationId: m.organizationId, role: "OWNER", status: "ACTIVE" },
      });
      if (activeOwners <= 1) {
        throw new BadRequestException(
          "This user is the only owner of an organization. Transfer ownership to another member or delete the organization first.",
        );
      }
    }

    const now = new Date();
    const originalEmail = target.email;
    const originalName = target.name;
    const tombstone = `deleted-${userId}@deleted.invalid`;
    const passwordHash = await bcrypt.hash(randomToken(32), 12);
    return this.inTransaction(async (db) => {
      await db.membership.updateMany({ where: { userId }, data: { status: "REVOKED" } });
      await db.userSession.updateMany({ where: { userId, revokedAt: null }, data: { revokedAt: now } });
      await db.user.update({
        where: { id: userId },
        data: {
          email: tombstone, normalizedEmail: tombstone, name: "Deleted user",
          passwordHash, isActive: false, status: "DEACTIVATED",
          isPlatformAdmin: false, deletedAt: now,
        },
      });
      await this.audit.record(
        {
          actorId, action: "USER_DELETED", resourceType: "User", resourceId: userId,
          metadata: { email: originalEmail, name: originalName },
        },
        db,
      );
      return { deleted: true, deletedAt: now };
    });
  }
}
