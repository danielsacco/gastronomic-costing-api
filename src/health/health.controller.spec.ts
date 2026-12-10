import { jest } from '@jest/globals';
import { Test } from '@nestjs/testing';
import { HealthService } from './health.service';
import { HealthController } from './health.controller';

describe('HealthController', () => {
  let healthController: HealthController;
  const healthService = {
    getLiveness: jest.fn(),
    getReadiness: jest.fn(),
  };

  beforeEach(async () => {
    healthService.getLiveness.mockReset();
    healthService.getReadiness.mockReset();
    const moduleRef = await Test.createTestingModule({
      controllers: [HealthController],
      providers: [{ provide: HealthService, useValue: healthService }],
    }).compile();

    healthController = moduleRef.get(HealthController);
  });

  it('delegates liveness checks', () => {
    healthService.getLiveness.mockReturnValue({ status: 'ok' });

    expect(healthController.getLiveness()).toEqual({ status: 'ok' });
  });

  it('delegates readiness checks', async () => {
    healthService.getReadiness.mockResolvedValue({ status: 'ready' });

    await expect(healthController.getReadiness()).resolves.toEqual({
      status: 'ready',
    });
  });
});
