import { BadRequestException, Body, Controller, ForbiddenException, Get, Inject, NotFoundException, Patch } from "@nestjs/common";
import { PRISMA, type PrismaClientLike } from "../../prisma/prisma.module";
import { CurrentUser, type RequestUser } from "../../common/decorators/auth.decorators";

@Controller("organizations")
export class OrganizationsController {
  constructor(@Inject(PRISMA) private readonly prisma: PrismaClientLike) {}

  @Get("current")
  async current(@CurrentUser() user: RequestUser) {
    const org = await this.prisma.organization.findFirst({ where: { id: user.organizationId, deletedAt: null } });
    if (!org) throw new NotFoundException("Organization not found");
    return org;
  }

  /** Rename the organization later, from inside the app. Sign-up no
   *  longer asks for an organization name; a workspace name is created
   *  automatically and the owner can change it here anytime. */
  @Patch("current")
  async rename(@CurrentUser() user: RequestUser, @Body() body: { name?: unknown }) {
    if (user.role !== "OWNER" && user.role !== "ADMIN") {
      throw new ForbiddenException("Only an organization owner or admin can rename it.");
    }
    const name = typeof body?.name === "string" ? body.name.trim() : "";
    if (name.length < 1 || name.length > 160) throw new BadRequestException("Organization name must be 1 to 160 characters.");
    const org = await this.prisma.organization.findFirst({ where: { id: user.organizationId, deletedAt: null } });
    if (!org) throw new NotFoundException("Organization not found");
    return this.prisma.organization.update({ where: { id: org.id }, data: { name } });
  }
}
