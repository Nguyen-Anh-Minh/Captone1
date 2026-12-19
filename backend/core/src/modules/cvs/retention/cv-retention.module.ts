import { Module } from '@nestjs/common';
import { ApplicationsModule } from '../../applications/applications.module';
import { CvsModule } from '../cvs.module';
import { CvOrphanFilesJob } from './cv-orphan-files.job';
import { CvRetentionJob } from './cv-retention.job';

/** Apart from CvsModule: it also needs ApplicationsModule, which itself imports CvsModule. */
@Module({
  imports: [CvsModule, ApplicationsModule],
  providers: [CvRetentionJob, CvOrphanFilesJob],
})
export class CvRetentionModule {}
