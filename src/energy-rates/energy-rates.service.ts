import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { EnergyType, Prisma } from '../generated/prisma/client';
import type { AuthenticatedUser } from '../auth/authenticated-user';
import { BusinessAccessService } from '../businesses/business-access.service';
import {
  InvalidDateTimeError,
  resolveEffectiveDateTime,
} from '../domain/dates/date-time';
import { DecimalValue } from '../domain/decimal/decimal-value';
import {
  getEnergyUnit,
  selectEffectiveEnergyRate,
} from '../domain/energy/energy-rates';
import { PrismaService } from '../prisma/prisma.service';
import { CreateEnergyRateDto } from './create-energy-rate.dto';
import {
  CurrentEnergyRatesResponseDto,
  EnergyRateResponseDto,
} from './energy-rate-response.dto';

const energyRateSelect = {
  id: true,
  energyType: true,
  unit: true,
  rate: true,
  currencyCode: true,
  provider: true,
  effectiveAt: true,
  createdAt: true,
  note: true,
} satisfies Prisma.EnergyRateSelect;

const rateOrderBy: Prisma.EnergyRateOrderByWithRelationInput[] = [
  { effectiveAt: 'desc' },
  { createdAt: 'desc' },
  { id: 'desc' },
];

type EnergyRatePayload = Prisma.EnergyRateGetPayload<{
  select: typeof energyRateSelect;
}>;

@Injectable()
export class EnergyRatesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly businessAccess: BusinessAccessService,
  ) {}

  async listHistory(
    user: AuthenticatedUser,
    businessId: string,
    energyType?: EnergyType,
  ): Promise<EnergyRateResponseDto[]> {
    await this.businessAccess.requireMember(businessId, user);
    const rates = await this.prisma.energyRate.findMany({
      where: {
        businessId,
        ...(energyType ? { energyType } : {}),
      },
      select: energyRateSelect,
      orderBy: rateOrderBy,
    });

    return rates.map((rate) => this.toResponse(rate));
  }

  async getCurrent(
    user: AuthenticatedUser,
    businessId: string,
    asOfInput?: string,
  ): Promise<CurrentEnergyRatesResponseDto> {
    await this.businessAccess.requireMember(businessId, user);
    const business = await this.findBusinessSettings(businessId);
    const asOf = this.resolveTimestamp(asOfInput, business.timeZone);

    const eligibleRates = await this.prisma.energyRate.findMany({
      where: {
        businessId,
        effectiveAt: { lte: asOf },
      },
      select: energyRateSelect,
      orderBy: rateOrderBy,
    });

    const electricity = selectEffectiveEnergyRate(
      eligibleRates.filter(
        (candidate) => candidate.energyType === EnergyType.ELECTRICITY,
      ),
      asOf,
    );
    const gas = selectEffectiveEnergyRate(
      eligibleRates.filter(
        (candidate) => candidate.energyType === EnergyType.GAS,
      ),
      asOf,
    );

    return {
      asOf: asOf.toISOString(),
      timeZone: business.timeZone,
      electricity: electricity ? this.toResponse(electricity) : null,
      gas: gas ? this.toResponse(gas) : null,
    };
  }

  async create(
    user: AuthenticatedUser,
    businessId: string,
    input: CreateEnergyRateDto,
  ): Promise<EnergyRateResponseDto> {
    await this.businessAccess.requireAdministrator(businessId, user);
    const business = await this.findBusinessSettings(businessId);
    const effectiveAt = this.resolveTimestamp(
      input.effectiveAt,
      business.timeZone,
    );
    const normalizedRate = DecimalValue.fromString(input.rate).toString();
    const unit = getEnergyUnit(input.energyType);

    const created = await this.prisma.energyRate.create({
      data: {
        businessId,
        energyType: input.energyType,
        unit,
        rate: normalizedRate,
        currencyCode: business.currencyCode,
        provider: input.provider || null,
        effectiveAt,
        createdBySubject: user.subject,
        createdByIssuer: user.issuer,
        note: input.note || null,
      },
      select: energyRateSelect,
    });

    return this.toResponse(created);
  }

  private async findBusinessSettings(businessId: string) {
    const business = await this.prisma.business.findUnique({
      where: { id: businessId },
      select: { currencyCode: true, timeZone: true },
    });

    if (!business) {
      throw new NotFoundException('Business not found');
    }

    return business;
  }

  private resolveTimestamp(value: string | undefined, timeZone: string): Date {
    try {
      return resolveEffectiveDateTime(value, timeZone);
    } catch (error) {
      if (error instanceof InvalidDateTimeError) {
        throw new BadRequestException(error.message);
      }
      throw error;
    }
  }

  private toResponse(rate: EnergyRatePayload): EnergyRateResponseDto {
    return {
      id: rate.id,
      energyType: rate.energyType,
      unit: rate.unit,
      rate: DecimalValue.fromString(rate.rate.toString()).toString(),
      currencyCode: rate.currencyCode,
      effectiveAt: rate.effectiveAt.toISOString(),
      createdAt: rate.createdAt.toISOString(),
      ...(rate.provider === null ? {} : { provider: rate.provider }),
      ...(rate.note === null ? {} : { note: rate.note }),
    };
  }
}
