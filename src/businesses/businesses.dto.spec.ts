import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { CreateBusinessDto } from './create-business.dto';
import { UpdateBusinessDto } from './update-business.dto';

describe('business request DTOs', () => {
  it('validates business creation with optional IANA timeZone', async () => {
    const validDefault = plainToInstance(CreateBusinessDto, {
      name: '  My bakery  ',
      currencyCode: ' ars ',
    });
    await expect(validate(validDefault)).resolves.toHaveLength(0);
    expect(validDefault.name).toBe('My bakery');
    expect(validDefault.currencyCode).toBe('ARS');

    const validExplicit = plainToInstance(CreateBusinessDto, {
      name: 'Madrid bakery',
      currencyCode: 'EUR',
      timeZone: ' Europe/Madrid ',
    });
    await expect(validate(validExplicit)).resolves.toHaveLength(0);
    expect(validExplicit.timeZone).toBe('Europe/Madrid');

    const invalidTimeZone = plainToInstance(CreateBusinessDto, {
      name: 'Bakery',
      currencyCode: 'ARS',
      timeZone: 'Invalid/Zone',
    });
    await expect(validate(invalidTimeZone)).resolves.toHaveLength(1);
  });

  it('validates business updates and rejects invalid time zones or empty names', async () => {
    const validUpdate = plainToInstance(UpdateBusinessDto, {
      name: '  Updated  ',
      timeZone: 'America/Argentina/Cordoba',
    });
    await expect(validate(validUpdate)).resolves.toHaveLength(0);

    const invalidUpdate = plainToInstance(UpdateBusinessDto, {
      name: '',
      timeZone: 'EST',
    });
    await expect(validate(invalidUpdate)).resolves.toHaveLength(2);
  });
});
