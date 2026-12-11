import { NotFoundException } from '@nestjs/common';
import { jest } from '@jest/globals';
import { BusinessRole } from '../generated/prisma/client';
import type { PrismaService } from '../prisma/prisma.service';
import { BusinessesService } from './businesses.service';

describe('BusinessesService', () => {
  const businessCreate = jest.fn();
  const membershipFindMany = jest.fn();
  const membershipFindUnique = jest.fn();
  const prisma = {
    business: { create: businessCreate },
    businessMembership: {
      findMany: membershipFindMany,
      findUnique: membershipFindUnique,
    },
  } as unknown as PrismaService;
  const service = new BusinessesService(prisma);
  const user = {
    subject: 'user-123',
    issuer: 'https://identity.example.test/realm',
  };
  const business = {
    id: '39bf15be-80ab-4b28-a1ef-0f7df0977d0f',
    name: 'My bakery',
    currencyCode: 'ARS',
    createdAt: new Date('2026-12-10T12:00:00.000Z'),
  };

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('creates a business and its administrator membership together', async () => {
    businessCreate.mockResolvedValue(business);

    await expect(
      service.create(user, {
        name: business.name,
        currencyCode: business.currencyCode,
      }),
    ).resolves.toEqual({
      ...business,
      createdAt: business.createdAt.toISOString(),
      role: BusinessRole.ADMINISTRATOR,
    });

    expect(businessCreate).toHaveBeenCalledWith({
      data: {
        name: business.name,
        currencyCode: business.currencyCode,
        createdBySubject: user.subject,
        createdByIssuer: user.issuer,
        memberships: {
          create: {
            userSubject: user.subject,
            role: BusinessRole.ADMINISTRATOR,
          },
        },
      },
      select: { id: true, name: true, currencyCode: true, createdAt: true },
    });
  });

  it('lists only the authenticated user memberships', async () => {
    membershipFindMany.mockResolvedValue([
      { business, role: BusinessRole.ADMINISTRATOR },
    ]);

    await expect(service.listForUser(user)).resolves.toEqual([
      {
        ...business,
        createdAt: business.createdAt.toISOString(),
        role: BusinessRole.ADMINISTRATOR,
      },
    ]);
    expect(membershipFindMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { userSubject: user.subject } }),
    );
  });

  it('returns an empty list when the user has no memberships', async () => {
    membershipFindMany.mockResolvedValue([]);

    await expect(service.listForUser(user)).resolves.toEqual([]);
  });

  it('finds a business through the authenticated user membership', async () => {
    membershipFindUnique.mockResolvedValue({
      business,
      role: BusinessRole.ADMINISTRATOR,
    });

    await expect(service.getForUser(user, business.id)).resolves.toEqual({
      ...business,
      createdAt: business.createdAt.toISOString(),
      role: BusinessRole.ADMINISTRATOR,
    });
    expect(membershipFindUnique).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          businessId_userSubject: {
            businessId: business.id,
            userSubject: user.subject,
          },
        },
      }),
    );
  });

  it('does not disclose a business without a user membership', async () => {
    membershipFindUnique.mockResolvedValue(null);

    await expect(service.getForUser(user, business.id)).rejects.toThrow(
      new NotFoundException('Business not found'),
    );
  });
});
