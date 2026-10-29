import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ProfileModule } from '../profile/profile.module';
import { CvsController } from './cvs.controller';
import { CvsService } from './cvs.service';
import { Cv, CvVersion } from './entities/cv.entity';

@Module({
  imports: [TypeOrmModule.forFeature([Cv, CvVersion]), ProfileModule],
  controllers: [CvsController],
  providers: [CvsService],
  exports: [CvsService],
})
export class CvsModule {}
