import { ConflictException, Controller, ForbiddenException, Get, Injectable, Module, NotFoundException, ParseUUIDPipe, Query } from '@nestjs/common';
import { InjectRepository, TypeOrmModule } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { AuthUser, CurrentUser, Roles } from '../../common/auth';
import { Cv, CvVersion, RoleCode } from '../../entities';
import { AiClient } from '../../infrastructure/ai-client/ai-client.service';

/**
 * ST-11: Core checks ownership and parse status, then asks the AI Service,
 * which serves from Redis or calls OKF through the OKF Adapter (Design §3.4).
 */
@Injectable()
export class MatchService {
  constructor(private readonly ai: AiClient, @InjectRepository(CvVersion) private readonly versions: Repository<CvVersion>) {}

  async get(studentId: string, cvVersionId: string, jobId: string) {
    const v = await this.versions.findOne({ where: { id: cvVersionId }, relations: { cv: true } });
    if (!v) throw new NotFoundException('CV version not found');
    if (v.cv.studentId !== studentId) throw new ForbiddenException();
    if (v.parseStatus === 'UPLOADED' || v.parseStatus === 'PARSING') return { status: 'PROCESSING' };
    if (v.parseStatus === 'FAILED') throw new ConflictException('CV parsing failed; upload the CV again');
    const result = await this.ai.post<Record<string, unknown>>('/internal/ai/match', { cvVersionId, jobId, userId: studentId });
    return { ...result, label: 'AI recommendation - decision support only' };
  }
}

@Controller('match')
export class MatchController {
  constructor(private readonly svc: MatchService) {}
  @Roles(RoleCode.STUDENT) @Get()
  get(@CurrentUser() u: AuthUser, @Query('cvVersionId', ParseUUIDPipe) cv: string, @Query('jobId', ParseUUIDPipe) job: string) {
    return this.svc.get(u.id, cv, job);
  }
}

@Module({ imports: [TypeOrmModule.forFeature([CvVersion, Cv])], controllers: [MatchController], providers: [MatchService] })
export class MatchModule {}
