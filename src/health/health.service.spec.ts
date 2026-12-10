import { jest } from '@jest/globals';
import { Logger } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { PrismaService } from '../prisma/prisma.service';
import { HealthService } from './health.service';

describe('HealthService', () => {
  let healthService: HealthService;
  let errorLog: Logger['error'];
  const queryRaw = jest.fn();

  beforeEach(async () => {
    errorLog = jest.spyOn(Logger.prototype, 'error').mockImplementation();
    queryRaw.mockReset();
    const moduleRef = await Test.createTestingModule({
      providers: [
        HealthService,
        { provide: PrismaService, useValue: { $queryRaw: queryRaw } },
      ],
    }).compile();

    healthService = moduleRef.get(HealthService);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('reports liveness without accessing PostgreSQL', () => {
    expect(healthService.getLiveness()).toEqual({ status: 'ok' });
    expect(queryRaw).not.toHaveBeenCalled();
  });

  it('reports readiness after a successful database query', async () => {
    queryRaw.mockResolvedValue([]);

    await expect(healthService.getReadiness()).resolves.toEqual({
      status: 'ready',
    });
    expect(queryRaw).toHaveBeenCalledTimes(1);
  });

  it('returns an unavailable error when PostgreSQL cannot be reached', async () => {
    queryRaw.mockRejectedValue(new Error('connection refused'));

    await expect(healthService.getReadiness()).rejects.toMatchObject({
      status: 503,
      message: 'Database is unavailable',
    });
    expect(errorLog).toHaveBeenCalledWith(
      'PostgreSQL readiness check failed',
      expect.any(String),
    );
  });

  it('does not expose a stack for non-Error database failures', async () => {
    queryRaw.mockRejectedValue('connection refused');

    await expect(healthService.getReadiness()).rejects.toMatchObject({
      status: 503,
      message: 'Database is unavailable',
    });
    expect(errorLog).toHaveBeenCalledWith(
      'PostgreSQL readiness check failed',
      undefined,
    );
  });
});
