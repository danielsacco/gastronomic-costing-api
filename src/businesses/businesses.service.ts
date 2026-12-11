import { Injectable, NotFoundException } from '@nestjs/common';
import { BusinessRole } from '../generated/prisma/client';
import type { AuthenticatedUser } from '../auth/authenticated-user';
import { PrismaService } from '../prisma/prisma.service';
import { BusinessResponseDto } from './business-response.dto';
import { CreateBusinessDto } from './create-business.dto';

@Injectable()
export class BusinessesService {
  constructor(private readonly prisma: PrismaService) {}

  async create(
    user: AuthenticatedUser,
    input: CreateBusinessDto,
  ): Promise<BusinessResponseDto> {
    const business = await this.prisma.business.create({
      data: {
        name: input.name,
        currencyCode: input.currencyCode,
        createdBySubject: user.subject,
        createdByIssuer: user.issuer,
        memberships: {
          create: {
            userSubject: user.subject,
            role: BusinessRole.ADMINISTRATOR,
          },
        },
      },
      select: {
        id: true,
        name: true,
        currencyCode: true,
        createdAt: true,
      },
    });

    return this.toResponse(business, BusinessRole.ADMINISTRATOR);
  }

  async listForUser(user: AuthenticatedUser): Promise<BusinessResponseDto[]> {
    const memberships = await this.prisma.businessMembership.findMany({
      where: { userSubject: user.subject },
      select: {
        role: true,
        business: {
          select: {
            id: true,
            name: true,
            currencyCode: true,
            createdAt: true,
          },
        },
      },
      orderBy: { createdAt: 'asc' },
    });

    return memberships.map(({ business, role }) =>
      this.toResponse(business, role),
    );
  }

  async getForUser(
    user: AuthenticatedUser,
    businessId: string,
  ): Promise<BusinessResponseDto> {
    const membership = await this.prisma.businessMembership.findUnique({
      where: {
        businessId_userSubject: {
          businessId,
          userSubject: user.subject,
        },
      },
      select: {
        role: true,
        business: {
          select: {
            id: true,
            name: true,
            currencyCode: true,
            createdAt: true,
          },
        },
      },
    });

    if (!membership) {
      throw new NotFoundException('Business not found');
    }

    return this.toResponse(membership.business, membership.role);
  }

  private toResponse(
    business: {
      id: string;
      name: string;
      currencyCode: string;
      createdAt: Date;
    },
    role: BusinessRole,
  ): BusinessResponseDto {
    return {
      id: business.id,
      name: business.name,
      currencyCode: business.currencyCode,
      createdAt: business.createdAt.toISOString(),
      role,
    };
  }
}
