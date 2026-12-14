import { BadRequestException, NotFoundException } from "@nestjs/common";
import { PlatformUsersService } from "./platform-users.service";

/* eslint-disable @typescript-eslint/no-explicit-any */

/**
 * Platform-admin user management guards: an admin can never suspend,
 * block, delete or demote themselves; the last active platform admin
 * can never lose access; a sole organization owner cannot be deleted;
 * suspend/block/delete revoke live sessions; every change is audited.
 */
function makeSvc() {
  const users: any[] = [
    {
      id: "admin-1", name: "Rudra", email: "rudra@example.com", normalizedEmail: "rudra@example.com",
      passwordHash: "hash", isActive: true, isPlatformAdmin: true, emailVerifiedAt: new Date(),
      status: "ACTIVE", lastLoginAt: new Date(), createdAt: new Date("2026-11-01"), deletedAt: null,
      memberships: [{ organizationId: "org-1", role: "OWNER", status: "ACTIVE", organization: { name: "Rudra Org" } }],
    },
    {
      id: "user-1", name: "Asha", email: "asha@example.com", normalizedEmail: "asha@example.com",
      passwordHash: "hash", isActive: true, isPlatformAdmin: false, emailVerifiedAt: null,
      status: "ACTIVE", lastLoginAt: null, createdAt: new Date("2026-12-01"), deletedAt: null,
      memberships: [{ organizationId: "org-1", role: "MEMBER", status: "ACTIVE", organization: { name: "Rudra Org" } }],
    },
    {
      id: "owner-1", name: "Solo", email: "solo@example.com", normalizedEmail: "solo@example.com",
      passwordHash: "hash", isActive: true, isPlatformAdmin: false, emailVerifiedAt: null,
      status: "ACTIVE", lastLoginAt: null, createdAt: new Date("2026-12-02"), deletedAt: null,
      memberships: [{ organizationId: "org-2", role: "OWNER", status: "ACTIVE", organization: { name: "Solo Org" } }],
    },
  ];
  const memberships: any[] = users.flatMap((u) =>
    u.memberships.map((m: any) => ({ userId: u.id, ...m })),
  );
  const sessions: any[] = [
    { id: "s-1", userId: "user-1", revokedAt: null },
    { id: "s-2", userId: "admin-1", revokedAt: null },
  ];
  const auditRows: any[] = [];

  const matches = (u: any, where: any): boolean => {
    if (!where) return true;
    if (where.id?.not && u.id === where.id.not) return false;
    if (where.normalizedEmail && u.normalizedEmail !== where.normalizedEmail) return false;
    if (where.isPlatformAdmin !== undefined && u.isPlatformAdmin !== where.isPlatformAdmin) return false;
    if (where.deletedAt === null && u.deletedAt) return false;
    if (where.status && u.status !== where.status) return false;
    if (where.OR) {
      return where.OR.some((clause: any) => {
        const [field, cond] = Object.entries(clause)[0] as [string, any];
        return String(u[field]).toLowerCase().includes(String(cond.contains).toLowerCase());
      });
    }
    return true;
  };

  const prisma: any = {
    user: {
      findMany: async ({ where }: any) => users.filter((u) => matches(u, where)),
      count: async ({ where }: any) => users.filter((u) => matches(u, where)).length,
      findUnique: async ({ where }: any) => users.find((u) => u.id === where.id) ?? null,
      findFirst: async ({ where }: any) => users.find((u) => matches(u, where)) ?? null,
      update: async ({ where, data }: any) => {
        const row = users.find((u) => u.id === where.id);
        Object.assign(row, data);
        return row;
      },
    },
    membership: {
      findMany: async ({ where }: any) =>
        memberships.filter((m) => m.userId === where.userId && (!where.status || m.status === where.status)),
      count: async ({ where }: any) =>
        memberships.filter(
          (m) => m.organizationId === where.organizationId && m.role === where.role && m.status === where.status,
        ).length,
      updateMany: async ({ where, data }: any) => {
        for (const m of memberships.filter((x) => x.userId === where.userId)) Object.assign(m, data);
        return { count: 1 };
      },
    },
    userSession: {
      count: async ({ where }: any) =>
        sessions.filter((s) => s.userId === where.userId && s.revokedAt === where.revokedAt).length,
      updateMany: async ({ where, data }: any) => {
        for (const s of sessions.filter((x) => x.userId === where.userId && x.revokedAt === null)) {
          Object.assign(s, data);
        }
        return { count: 1 };
      },
    },
  };
  const audit: any = { record: async (r: any) => { auditRows.push(r); } };
  return { svc: new PlatformUsersService(prisma, audit), users, sessions, memberships, auditRows };
}

describe("platform user management", () => {
  it("lists users with search and status filters, never the password hash", async () => {
    const { svc } = makeSvc();
    const all = await svc.listUsers({});
    expect(all.total).toBe(3);
    expect(JSON.stringify(all)).not.toContain("passwordHash");
    const found = await svc.listUsers({ search: "asha" });
    expect(found.items.map((u: any) => u.id)).toEqual(["user-1"]);
    const none = await svc.listUsers({ status: "SUSPENDED" });
    expect(none.total).toBe(0);
  });

  it("suspend revokes sessions and audits; reactivate restores", async () => {
    const { svc, users, sessions, auditRows } = makeSvc();
    const out: any = await svc.suspend("admin-1", "user-1");
    expect(out.status).toBe("SUSPENDED");
    expect(users.find((u) => u.id === "user-1").status).toBe("SUSPENDED");
    expect(sessions.find((s) => s.id === "s-1").revokedAt).toBeInstanceOf(Date);
    expect(auditRows.map((r) => r.action)).toContain("USER_SUSPENDED");
    await expect(svc.suspend("admin-1", "user-1")).rejects.toBeInstanceOf(BadRequestException);
    const back: any = await svc.reactivate("admin-1", "user-1");
    expect(back.status).toBe("ACTIVE");
    expect(auditRows.map((r) => r.action)).toContain("USER_REACTIVATED");
  });

  it("an admin cannot suspend, block, delete or demote themselves", async () => {
    const { svc } = makeSvc();
    await expect(svc.suspend("admin-1", "admin-1")).rejects.toBeInstanceOf(BadRequestException);
    await expect(svc.block("admin-1", "admin-1")).rejects.toBeInstanceOf(BadRequestException);
    await expect(svc.deleteUser("admin-1", "admin-1")).rejects.toBeInstanceOf(BadRequestException);
    await expect(svc.update("admin-1", "admin-1", { isPlatformAdmin: false })).rejects.toBeInstanceOf(BadRequestException);
  });

  it("the last active platform admin cannot be suspended by another admin", async () => {
    const { svc, users } = makeSvc();
    users.push({
      id: "admin-2", name: "Second", email: "second@example.com", normalizedEmail: "second@example.com",
      passwordHash: "hash", isActive: true, isPlatformAdmin: true, emailVerifiedAt: null,
      status: "SUSPENDED", lastLoginAt: null, createdAt: new Date(), deletedAt: null, memberships: [],
    });
    // admin-1 is the only ACTIVE platform admin; admin-2 (suspended) cannot remove them.
    await expect(svc.suspend("admin-2", "admin-1")).rejects.toBeInstanceOf(BadRequestException);
    await expect(svc.deleteUser("admin-2", "admin-1")).rejects.toBeInstanceOf(BadRequestException);
  });

  it("block sets DEACTIVATED and revokes sessions", async () => {
    const { svc, sessions, auditRows } = makeSvc();
    const out: any = await svc.block("admin-1", "user-1");
    expect(out.status).toBe("DEACTIVATED");
    expect(sessions.find((s) => s.id === "s-1").revokedAt).toBeInstanceOf(Date);
    expect(auditRows.map((r) => r.action)).toContain("USER_BLOCKED");
  });

  it("email edit refuses clashes, unverifies the new address and revokes sessions", async () => {
    const { svc, users, sessions, auditRows } = makeSvc();
    await expect(svc.update("admin-1", "user-1", { email: "RUDRA@example.com" })).rejects.toBeInstanceOf(BadRequestException);
    await expect(svc.update("admin-1", "user-1", {})).rejects.toBeInstanceOf(BadRequestException);
    const out: any = await svc.update("admin-1", "user-1", { email: "asha.new@example.com", name: "Asha New" });
    expect(out.email).toBe("asha.new@example.com");
    expect(out.emailVerified).toBe(false);
    expect(users.find((u) => u.id === "user-1").normalizedEmail).toBe("asha.new@example.com");
    expect(sessions.find((s) => s.id === "s-1").revokedAt).toBeInstanceOf(Date);
    const row = auditRows.find((r) => r.action === "USER_UPDATED");
    expect(row.metadata.changed).toEqual(expect.arrayContaining(["name", "email"]));
  });

  it("delete tombstones the account, revokes memberships and sessions, audits the old email", async () => {
    const { svc, users, sessions, memberships, auditRows } = makeSvc();
    const out: any = await svc.deleteUser("admin-1", "user-1");
    expect(out.deleted).toBe(true);
    const row = users.find((u) => u.id === "user-1");
    expect(row.email).toBe("deleted-user-1@deleted.invalid");
    expect(row.name).toBe("Deleted user");
    expect(row.status).toBe("DEACTIVATED");
    expect(row.deletedAt).toBeInstanceOf(Date);
    expect(memberships.find((m) => m.userId === "user-1").status).toBe("REVOKED");
    expect(sessions.find((s) => s.id === "s-1").revokedAt).toBeInstanceOf(Date);
    const audit = auditRows.find((r) => r.action === "USER_DELETED");
    expect(audit.metadata.email).toBe("asha@example.com");
    await expect(svc.suspend("admin-1", "user-1")).rejects.toBeInstanceOf(BadRequestException);
  });

  it("a sole organization owner cannot be deleted", async () => {
    const { svc } = makeSvc();
    await expect(svc.deleteUser("admin-1", "owner-1")).rejects.toBeInstanceOf(BadRequestException);
  });

  it("unknown user is a 404", async () => {
    const { svc } = makeSvc();
    await expect(svc.getUser("nope")).rejects.toBeInstanceOf(NotFoundException);
    await expect(svc.suspend("admin-1", "nope")).rejects.toBeInstanceOf(NotFoundException);
  });
});
