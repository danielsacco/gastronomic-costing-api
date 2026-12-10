import { jest } from '@jest/globals';
import { PrismaService } from './prisma.service';

describe('PrismaService', () => {
  let prismaService: PrismaService;

  beforeEach(() => {
    prismaService = new PrismaService(
      'postgresql://gastronomic:local-development-only@localhost:5432/gastronomic_costing',
    );
  });

  afterEach(async () => {
    await prismaService.$disconnect();
  });

  it('connects during module initialization', async () => {
    const connect = jest
      .spyOn(prismaService, '$connect')
      .mockResolvedValue(prismaService);

    await prismaService.onModuleInit();

    expect(connect).toHaveBeenCalledTimes(1);
  });

  it('disconnects during module destruction', async () => {
    const disconnect = jest
      .spyOn(prismaService, '$disconnect')
      .mockResolvedValue(prismaService);

    await prismaService.onModuleDestroy();

    expect(disconnect).toHaveBeenCalledTimes(1);
  });
});
