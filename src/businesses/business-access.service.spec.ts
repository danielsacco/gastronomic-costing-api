import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { jest } from '@jest/globals';
import { BusinessRole } from '../generated/prisma/client';
import type { PrismaService } from '../prisma/prisma.service';
import { BusinessAccessService } from './business-access.service';

describe('BusinessAccessService', () => {
  const membershipFindUnique = jest.fn();
  const prisma = {
    businessMembership: { findUnique: membershipFindUnique },
  } as unknown as PrismaService;
  const service = new BusinessAccessService(prisma);
  const user = { subject: 'user-123', issuer: 'https://id.example.test' };
  const businessId = '39bf15be-80ab-4b28-a1ef-0f7df0977d0f';

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('returns the member role for a tenant-scoped membership', async () => {
    membershipFindUnique.mockResolvedValue({
      role: BusinessRole.OPERATOR,
    });

    await expect(service.requireMember(businessId, user)).resolves.toBe(
      BusinessRole.OPERATOR,
    );
    expect(membershipFindUnique).toHaveBeenCalledWith({
      where: {
        businessId_userSubject: {
          businessId,
          userSubject: user.subject,
        },
      },
      select: { role: true },
    });
  });

  it('hides businesses from users without a membership', async () => {
    membershipFindUnique.mockResolvedValue(null);

    await expect(service.requireMember(businessId, user)).rejects.toThrow(
      new NotFoundException('Business not found'),
    );
  });

  it('allows administrators and operators to write', async () => {
    for (const role of [BusinessRole.ADMINISTRATOR, BusinessRole.OPERATOR]) {
      membershipFindUnique.mockResolvedValue({ role });
      await expect(
        service.requireWriter(businessId, user),
      ).resolves.toBeUndefined();
    }
  });

  it('denies write access to viewers', async () => {
    membershipFindUnique.mockResolvedValue({ role: BusinessRole.VIEWER });

    await expect(service.requireWriter(businessId, user)).rejects.toThrow(
      new ForbiddenException('You cannot modify this business'),
    );
  });

  it('allows only administrators for administrator-only actions', async () => {
    membershipFindUnique.mockResolvedValue({
      role: BusinessRole.ADMINISTRATOR,
    });
    await expect(
      service.requireAdministrator(businessId, user),
    ).resolves.toBeUndefined();

    for (const role of [BusinessRole.OPERATOR, BusinessRole.VIEWER]) {
      membershipFindUnique.mockResolvedValue({ role });
      await expect(
        service.requireAdministrator(businessId, user),
      ).rejects.toThrow(
        new ForbiddenException(
          'Only business administrators can perform this action',
        ),
      );
    }
  });
});
