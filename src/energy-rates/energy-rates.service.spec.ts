import { BadRequestException, NotFoundException } from '@nestjs/common';
import { jest } from '@jest/globals';
import { EnergyType } from '../generated/prisma/client';
import type { BusinessAccessService } from '../businesses/business-access.service';
import type { PrismaService } from '../prisma/prisma.service';
import { EnergyRatesService } from './energy-rates.service';

describe('EnergyRatesService', () => {
  const businessFindUnique = jest.fn();
  const energyRateFindMany = jest.fn();
  const energyRateCreate = jest.fn();
  const requireMember = jest.fn();
  const requireAdministrator = jest.fn();
  const businessAccess = {
    requireMember,
    requireAdministrator,
  } as unknown as BusinessAccessService;
  const prisma = {
    business: { findUnique: businessFindUnique },
    energyRate: {
      findMany: energyRateFindMany,
      create: energyRateCreate,
    },
  } as unknown as PrismaService;
  const service = new EnergyRatesService(prisma, businessAccess);
  const user = {
    subject: 'admin-1',
    issuer: 'https://identity.example.test/realm',
  };
  const businessId = '39bf15be-80ab-4b28-a1ef-0f7df0977d0f';

  const electricityRow = {
    id: '11111111-1111-1111-1111-111111111111',
    energyType: EnergyType.ELECTRICITY,
    unit: 'kWh',
    rate: '142.500',
    currencyCode: 'ARS',
    provider: 'Edenor',
    effectiveAt: new Date('2026-12-10T13:00:00.000Z'),
    createdAt: new Date('2026-12-10T12:00:00.000Z'),
    note: 'Tariff A',
  };

  const gasRow = {
    id: '22222222-2222-2222-2222-222222222222',
    energyType: EnergyType.GAS,
    unit: 'm³',
    rate: '89.25',
    currencyCode: 'ARS',
    provider: null,
    effectiveAt: new Date('2026-12-05T03:00:00.000Z'),
    createdAt: new Date('2026-12-05T03:00:00.000Z'),
    note: null,
  };

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('creates an electricity rate for an administrator and resolves wall-clock time in business timeZone', async () => {
    businessFindUnique.mockResolvedValue({
      currencyCode: 'ARS',
      timeZone: 'America/Argentina/Buenos_Aires',
    });
    energyRateCreate.mockResolvedValue(electricityRow);

    const created = await service.create(user, businessId, {
      energyType: EnergyType.ELECTRICITY,
      rate: '142.500',
      provider: 'Edenor',
      effectiveAt: '2026-12-10T10:00',
      note: 'Tariff A',
    });

    expect(requireAdministrator).toHaveBeenCalledWith(businessId, user);
    expect(energyRateCreate).toHaveBeenCalledWith({
      data: {
        businessId,
        energyType: EnergyType.ELECTRICITY,
        unit: 'kWh',
        rate: '142.5',
        currencyCode: 'ARS',
        provider: 'Edenor',
        effectiveAt: new Date('2026-12-10T13:00:00.000Z'),
        createdBySubject: user.subject,
        createdByIssuer: user.issuer,
        note: 'Tariff A',
      },
      select: {
        id: true,
        energyType: true,
        unit: true,
        rate: true,
        currencyCode: true,
        provider: true,
        effectiveAt: true,
        createdAt: true,
        note: true,
      },
    });
    expect(created).toEqual({
      id: electricityRow.id,
      energyType: EnergyType.ELECTRICITY,
      unit: 'kWh',
      rate: '142.5',
      currencyCode: 'ARS',
      provider: 'Edenor',
      effectiveAt: electricityRow.effectiveAt.toISOString(),
      createdAt: electricityRow.createdAt.toISOString(),
      note: 'Tariff A',
    });
    expect(created).not.toHaveProperty('createdBySubject');
    expect(created).not.toHaveProperty('createdByIssuer');
  });

  it('creates a gas rate with m³ unit and omits optional null fields', async () => {
    businessFindUnique.mockResolvedValue({
      currencyCode: 'ARS',
      timeZone: 'America/Argentina/Buenos_Aires',
    });
    energyRateCreate.mockResolvedValue(gasRow);

    const created = await service.create(user, businessId, {
      energyType: EnergyType.GAS,
      rate: '89.25',
    });

    expect(created.unit).toBe('m³');
    expect(created).not.toHaveProperty('provider');
    expect(created).not.toHaveProperty('note');
  });

  it('rejects nonexistent DST wall-clock timestamps and missing businesses', async () => {
    businessFindUnique.mockResolvedValueOnce(null);
    await expect(
      service.create(user, businessId, {
        energyType: EnergyType.ELECTRICITY,
        rate: '100',
      }),
    ).rejects.toThrow(new NotFoundException('Business not found'));

    businessFindUnique.mockResolvedValueOnce({
      currencyCode: 'ARS',
      timeZone: 'Europe/Madrid',
    });
    await expect(
      service.create(user, businessId, {
        energyType: EnergyType.ELECTRICITY,
        rate: '100',
        effectiveAt: '2026-03-29T02:30',
      }),
    ).rejects.toThrow(BadRequestException);
  });

  it('lists energy rate history filtered by optional energyType', async () => {
    energyRateFindMany.mockResolvedValue([electricityRow, gasRow]);

    const history = await service.listHistory(
      user,
      businessId,
      EnergyType.ELECTRICITY,
    );

    expect(requireMember).toHaveBeenCalledWith(businessId, user);
    expect(energyRateFindMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { businessId, energyType: EnergyType.ELECTRICITY },
      }),
    );
    expect(history).toHaveLength(2);
  });

  it('resolves the effective electricity and gas rates at asOf without selecting future rates', async () => {
    businessFindUnique.mockResolvedValue({
      currencyCode: 'ARS',
      timeZone: 'America/Argentina/Buenos_Aires',
    });
    const futureElectricity = {
      ...electricityRow,
      id: '33333333-3333-3333-3333-333333333333',
      rate: '200',
      effectiveAt: new Date('2026-12-31T03:00:00.000Z'),
    };
    energyRateFindMany.mockResolvedValue([
      futureElectricity,
      electricityRow,
      gasRow,
    ]);

    const current = await service.getCurrent(
      user,
      businessId,
      '2026-12-20T10:00',
    );

    expect(requireMember).toHaveBeenCalledWith(businessId, user);
    expect(current).toMatchObject({
      asOf: '2026-12-20T13:00:00.000Z',
      timeZone: 'America/Argentina/Buenos_Aires',
      electricity: {
        id: electricityRow.id,
        rate: '142.5',
      },
      gas: {
        id: gasRow.id,
        rate: '89.25',
      },
    });
  });

  it('returns null rates when none are effective at asOf', async () => {
    businessFindUnique.mockResolvedValue({
      currencyCode: 'ARS',
      timeZone: 'America/Argentina/Buenos_Aires',
    });
    energyRateFindMany.mockResolvedValue([]);

    const current = await service.getCurrent(user, businessId);
    expect(current.electricity).toBeNull();
    expect(current.gas).toBeNull();
  });
});
