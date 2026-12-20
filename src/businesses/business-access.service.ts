import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { BusinessRole } from '../generated/prisma/client';
import type { AuthenticatedUser } from '../auth/authenticated-user';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class BusinessAccessService {
  constructor(private readonly prisma: PrismaService) {}

  async requireMember(
    businessId: string,
    user: AuthenticatedUser,
  ): Promise<BusinessRole> {
    const membership = await this.prisma.businessMembership.findUnique({
      where: {
        businessId_userSubject: {
          businessId,
          userSubject: user.subject,
        },
      },
      select: { role: true },
    });

    if (!membership) {
      throw new NotFoundException('Business not found');
    }

    return membership.role;
  }

  async requireWriter(
    businessId: string,
    user: AuthenticatedUser,
  ): Promise<void> {
    const role = await this.requireMember(businessId, user);
    if (role === BusinessRole.VIEWER) {
      throw new ForbiddenException('You cannot modify this business');
    }
  }

  async requireAdministrator(
    businessId: string,
    user: AuthenticatedUser,
  ): Promise<void> {
    const role = await this.requireMember(businessId, user);
    if (role !== BusinessRole.ADMINISTRATOR) {
      throw new ForbiddenException(
        'Only business administrators can perform this action',
      );
    }
  }
}
