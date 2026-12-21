import { BadRequestException, Inject, Injectable } from "@nestjs/common";
import {
  KILL_SWITCHES, RATE_LIMIT_BOUNDS, evaluateWork, normalizeRateLimits,
  type KillSwitch, type PlatformControlState, type RateLimits, type WorkClass, type WorkDecision,
} from "@zerosweep/security-sdk";
import { applyRateLimits } from "../../common/rate-limit-config";
import { PRISMA, type PrismaClientLike } from "../../prisma/prisma.module";
import type { RequestUser } from "../../common/decorators/auth.decorators";
import { AuditService } from "../audit/audit.service";
import { requirePlatformPermission } from "./permissions";

/**
 * Platform control plane (Prompt 38 §158/§159/§202): maintenance mode
 * and per-work-class kill switches, persisted as one global row and
 * audited on every change. Dangerous changes require an explicit
 * `confirm: true` in the request AND the MANAGE_MAINTENANCE permission.
 * Enforcement points call assertWorkAllowed — reads, health and the
 * admin plane itself are never blocked (operators must be able to see
 * and fix the platform while it is switched off).
 */
@Injectable()
export class PlatformControlService {
  constructor(
    @Inject(PRISMA) private readonly prisma: PrismaClientLike,
    private readonly audit: AuditService,
  ) {}

  async getState(): Promise<PlatformControlState> {
    const row = await this.prisma.platformControl.findUnique({ where: { key: "platform" } });
    if (!row) return { maintenanceMode: false, signupsEnabled: false, killSwitches: {}, rateLimits: normalizeRateLimits(null) };
    return {
      maintenanceMode: row.maintenanceMode,
      signupsEnabled: row.signupsEnabled ?? false,
      maintenanceMessage: row.maintenanceMessage ?? undefined,
      killSwitches: (row.killSwitches ?? {}) as PlatformControlState["killSwitches"],
      rateLimits: normalizeRateLimits(row.rateLimits),
    };
  }

  private async upsert(state: PlatformControlState, userId: string) {
    await this.prisma.platformControl.upsert({
      where: { key: "platform" },
      create: {
        key: "platform",
        maintenanceMode: state.maintenanceMode,
        signupsEnabled: state.signupsEnabled,
        maintenanceMessage: state.maintenanceMessage ?? null,
        killSwitches: state.killSwitches as never,
        rateLimits: normalizeRateLimits(state.rateLimits) as never,
        updatedById: userId,
      },
      update: {
        maintenanceMode: state.maintenanceMode,
        signupsEnabled: state.signupsEnabled,
        maintenanceMessage: state.maintenanceMessage ?? null,
        killSwitches: state.killSwitches as never,
        rateLimits: normalizeRateLimits(state.rateLimits) as never,
        updatedById: userId,
      },
    });
  }

  async setMaintenance(
    user: RequestUser,
    input: { enabled: boolean; message?: string; confirm?: boolean },
  ): Promise<PlatformControlState> {
    requirePlatformPermission(user, "MANAGE_MAINTENANCE");
    if (input.confirm !== true) {
      throw new BadRequestException("maintenance mode changes require explicit confirmation (§202)");
    }
    const state = await this.getState();
    state.maintenanceMode = input.enabled;
    state.maintenanceMessage = input.enabled ? input.message : undefined;
    await this.upsert(state, user.id);
    await this.audit.record({
      actorId: user.id, organizationId: user.organizationId,
      action: input.enabled ? "PLATFORM_MAINTENANCE_ENABLED" : "PLATFORM_MAINTENANCE_DISABLED",
      resourceType: "PlatformControl", resourceId: "platform",
      metadata: input.enabled && input.message ? { message: input.message } : {},
    });
    return state;
  }

  /** Public sign-up switch: the owner enables/disables new registrations
   *  from the admin plane. Default off; audited like every control. */
  async setSignups(
    user: RequestUser,
    input: { enabled: boolean; confirm?: boolean },
  ): Promise<PlatformControlState> {
    requirePlatformPermission(user, "MANAGE_MAINTENANCE");
    if (input.confirm !== true) {
      throw new BadRequestException("sign-up changes require explicit confirmation");
    }
    const state = await this.getState();
    state.signupsEnabled = input.enabled;
    await this.upsert(state, user.id);
    await this.audit.record({
      actorId: user.id, organizationId: user.organizationId,
      action: input.enabled ? "SIGNUPS_ENABLED" : "SIGNUPS_DISABLED",
      resourceType: "PlatformControl", resourceId: "platform",
      metadata: {},
    });
    return state;
  }

  async setKillSwitch(
    user: RequestUser,
    input: { switch: string; enabled: boolean; reason?: string; confirm?: boolean },
  ): Promise<PlatformControlState> {
    requirePlatformPermission(user, "MANAGE_MAINTENANCE");
    if (!(KILL_SWITCHES as readonly string[]).includes(input.switch)) {
      throw new BadRequestException(`unknown kill switch ${input.switch} — closed set: ${KILL_SWITCHES.join(", ")}`);
    }
    if (input.confirm !== true) {
      throw new BadRequestException("kill switch changes require explicit confirmation (§202)");
    }
    const state = await this.getState();
    const name = input.switch as KillSwitch;
    state.killSwitches[name] = input.enabled
      ? { enabled: true, reason: input.reason, setById: user.id, setAt: new Date().toISOString() }
      : { enabled: false };
    await this.upsert(state, user.id);
    // Enabling the scan-starts switch uses the §204 SCAN_KILL_SWITCH_*
    // actions; other switches record the platform maintenance actions
    // with the switch name in metadata.
    const action = name === "SCAN_STARTS"
      ? (input.enabled ? "SCAN_KILL_SWITCH_ENABLED" : "SCAN_KILL_SWITCH_DISABLED")
      : (input.enabled ? "PLATFORM_MAINTENANCE_ENABLED" : "PLATFORM_MAINTENANCE_DISABLED");
    await this.audit.record({
      actorId: user.id, organizationId: user.organizationId,
      action, resourceType: "PlatformControl", resourceId: "platform",
      metadata: { switch: name, ...(input.reason ? { reason: input.reason } : {}) },
    });
    return state;
  }

  /** Load persisted rate limits into the live cache + Free Scan
   *  shared file. Called on boot; setRateLimits refreshes on change. */
  async syncRateLimits(): Promise<RateLimits> {
    return applyRateLimits((await this.getState()).rateLimits);
  }

  /** Operator rate limits (Admin > Platform Ops): validated against
   *  the shared bounds, persisted, audited, and applied live — the
   *  middleware cache and the Free Scan file update in the same call,
   *  no restart. Partial input merges over current values. */
  async setRateLimits(
    user: RequestUser,
    input: Partial<RateLimits> & { confirm?: boolean },
  ): Promise<PlatformControlState> {
    requirePlatformPermission(user, "MANAGE_MAINTENANCE");
    if (input.confirm !== true) {
      throw new BadRequestException("rate limit changes require explicit confirmation");
    }
    const state = await this.getState();
    const next: RateLimits = { ...normalizeRateLimits(state.rateLimits) };
    (Object.keys(RATE_LIMIT_BOUNDS) as (keyof RateLimits)[]).forEach((k) => {
      const v = input[k];
      if (v === undefined) return;
      const { min, max } = RATE_LIMIT_BOUNDS[k];
      if (typeof v !== "number" || !Number.isInteger(v) || v < min || v > max) {
        throw new BadRequestException(`${k} must be a whole number between ${min} and ${max}`);
      }
      next[k] = v;
    });
    state.rateLimits = next;
    await this.upsert(state, user.id);
    applyRateLimits(next);
    await this.audit.record({
      actorId: user.id, organizationId: user.organizationId,
      action: "RATE_LIMITS_UPDATED",
      resourceType: "PlatformControl", resourceId: "platform",
      metadata: { ...next },
    });
    return state;
  }

  /** Enforcement helper (§158): used by scan start today; AI/report/
   *  integration gates call the same function. Never throws for READ /
   *  ADMIN work classes. */
  async checkWork(work: WorkClass): Promise<WorkDecision> {
    return evaluateWork(await this.getState(), work);
  }
}

