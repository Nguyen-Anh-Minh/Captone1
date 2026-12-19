import { Controller, Get, Query } from '@nestjs/common';
import { AuthUser, CurrentUser, Public, Roles } from '../../common/auth';
import { RoleCode } from '../users/entities/user.entity';
import { ForecastQuery, TrendsQuery } from './market.dto';
import { MarketService } from './market.service';

@Controller('market')
export class MarketController {
  constructor(private readonly svc: MarketService) {}

  @Public() @Get('trends') trends(@Query() q: TrendsQuery) { return this.svc.trends(q.sector, q.limit ?? 15); }
  @Public() @Get('forecast') forecast(@Query() q: ForecastQuery) {
    return this.svc.forecast(q.skills.split(',').map((s) => s.trim()).filter(Boolean), q.horizon ?? 3);
  }
  @Roles(RoleCode.STUDENT) @Get('for-me') forMe(@CurrentUser() u: AuthUser, @Query() q: TrendsQuery) { return this.svc.forMe(u.id, q.sector); }
}
