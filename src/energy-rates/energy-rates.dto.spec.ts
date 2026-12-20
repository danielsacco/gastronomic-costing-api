import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { EnergyType } from '../generated/prisma/client';
import { CreateEnergyRateDto } from './create-energy-rate.dto';
import {
  CurrentEnergyRatesQueryDto,
  EnergyRatesQueryDto,
} from './energy-rates-query.dto';

describe('energy rate request DTOs', () => {
  it('validates electricity and gas rate payloads', async () => {
    const electricity = plainToInstance(CreateEnergyRateDto, {
      energyType: EnergyType.ELECTRICITY,
      rate: '142.50',
      provider: '  Edenor  ',
      effectiveAt: '2026-12-20T10:00',
      note: '  Summer tariff  ',
    });

    await expect(validate(electricity)).resolves.toHaveLength(0);
    expect(electricity.provider).toBe('Edenor');
    expect(electricity.note).toBe('Summer tariff');

    const gas = plainToInstance(CreateEnergyRateDto, {
      energyType: EnergyType.GAS,
      rate: '0',
      effectiveAt: '2026-12-20T10:00:00-03:00',
    });
    await expect(validate(gas)).resolves.toHaveLength(0);
  });

  it('rejects negative rates, scientific notation, invalid types, and bad dates', async () => {
    const invalid = plainToInstance(CreateEnergyRateDto, {
      energyType: 'WATER',
      rate: '-5',
      effectiveAt: '2026-02-30T10:00',
    });

    const errors = await validate(invalid);
    expect(errors.map(({ property }) => property)).toEqual(
      expect.arrayContaining(['energyType', 'rate', 'effectiveAt']),
    );

    const scientific = plainToInstance(CreateEnergyRateDto, {
      energyType: EnergyType.ELECTRICITY,
      rate: '1e3',
    });
    await expect(validate(scientific)).resolves.toHaveLength(1);
  });

  it('validates energy-rate history and current-rate query filters', async () => {
    const historyQuery = plainToInstance(EnergyRatesQueryDto, {
      energyType: EnergyType.GAS,
    });
    await expect(validate(historyQuery)).resolves.toHaveLength(0);

    const invalidHistoryQuery = plainToInstance(EnergyRatesQueryDto, {
      energyType: 'STEAM',
    });
    await expect(validate(invalidHistoryQuery)).resolves.toHaveLength(1);

    const currentQuery = plainToInstance(CurrentEnergyRatesQueryDto, {
      asOf: '2026-12-20T15:30',
    });
    await expect(validate(currentQuery)).resolves.toHaveLength(0);

    const invalidCurrentQuery = plainToInstance(CurrentEnergyRatesQueryDto, {
      asOf: '2026-12-20',
    });
    await expect(validate(invalidCurrentQuery)).resolves.toHaveLength(1);
  });
});
