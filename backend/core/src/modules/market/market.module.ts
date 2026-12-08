import { Module } from '@nestjs/common';
import { CvsModule } from '../cvs/cvs.module';
import { JobsModule } from '../jobs/jobs.module';
import { ProfileModule } from '../profile/profile.module';
import { MarketController } from './market.controller';
import { MarketService } from './market.service';

@Module({
  imports: [ProfileModule, JobsModule, CvsModule],
  controllers: [MarketController],
  providers: [MarketService],
})
export class MarketModule {}
