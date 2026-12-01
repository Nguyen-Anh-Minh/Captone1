import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ProfileModule } from '../profile/profile.module';
import { CvHighlightsController } from './cv-highlights.controller';
import { CvsController } from './cvs.controller';
import { CvReviewService } from './cv-review.service';
import { CvsService } from './cvs.service';
import { CvAccessLog } from './entities/cv-access-log.entity';
import { Cv, CvVersion } from './entities/cv.entity';

@Module({
  imports: [TypeOrmModule.forFeature([Cv, CvVersion, CvAccessLog]), ProfileModule],
  controllers: [CvsController, CvHighlightsController],
  providers: [CvsService, CvReviewService],
  exports: [CvsService],
})
export class CvsModule {}
