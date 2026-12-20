import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { BusinessRole, Prisma } from '../generated/prisma/client';
import type { AuthenticatedUser } from '../auth/authenticated-user';
import { defaultBusinessTimeZone } from '../domain/dates/date-time';
import { PrismaService } from '../prisma/prisma.service';
import { BusinessAccessService } from './business-access.service';
import { BusinessResponseDto } from './business-response.dto';
import { CreateBusinessDto } from './create-business.dto';
import { UpdateBusinessDto } from './update-business.dto';

const businessSelect = {
  id: true,
  name: true,
  currencyCode: true,
  timeZone: true,
  createdAt: true,
} satisfies Prisma.BusinessSelect;

@Injectable()
export class BusinessesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly businessAccess: BusinessAccessService,
  ) {}

  async create(
    user: AuthenticatedUser,
    input: CreateBusinessDto,
  ): Promise<BusinessResponseDto> {
    const business = await this.prisma.business.create({
      data: {
        name: input.name,
        currencyCode: input.currencyCode,
        timeZone: input.timeZone ?? defaultBusinessTimeZone,
        createdBySubject: user.subject,
        createdByIssuer: user.issuer,
        memberships: {
          create: {
            userSubject: user.subject,
            role: BusinessRole.ADMINISTRATOR,
          },
        },
      },
      select: businessSelect,
    });

    return this.toResponse(business, BusinessRole.ADMINISTRATOR);
  }

  async listForUser(user: AuthenticatedUser): Promise<BusinessResponseDto[]> {
    const memberships = await this.prisma.businessMembership.findMany({
      where: { userSubject: user.subject },
      select: {
        role: true,
        business: {
          select: businessSelect,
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
          select: businessSelect,
        },
      },
    });

    if (!membership) {
      throw new NotFoundException('Business not found');
    }

    return this.toResponse(membership.business, membership.role);
  }

  async update(
    user: AuthenticatedUser,
    businessId: string,
    input: UpdateBusinessDto,
  ): Promise<BusinessResponseDto> {
    await this.businessAccess.requireAdministrator(businessId, user);
    if (Object.values(input).every((value) => value === undefined)) {
      throw new BadRequestException('At least one business field is required');
    }

    const data: Prisma.BusinessUpdateInput = {};
    if (input.name !== undefined) {
      data.name = input.name;
    }
    if (input.timeZone !== undefined) {
      data.timeZone = input.timeZone;
    }

    const business = await this.prisma.business.update({
      where: { id: businessId },
      data,
      select: businessSelect,
    });

    return this.toResponse(business, BusinessRole.ADMINISTRATOR);
  }

  private toResponse(
    business: Prisma.BusinessGetPayload<{ select: typeof businessSelect }>,
    role: BusinessRole,
  ): BusinessResponseDto {
    return {
      id: business.id,
      name: business.name,
      currencyCode: business.currencyCode,
      timeZone: business.timeZone,
      createdAt: business.createdAt.toISOString(),
      role,
    };
  }
}
