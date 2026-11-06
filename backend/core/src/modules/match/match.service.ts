import { ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { AiClient } from '../../infrastructure/ai-client/ai-client.service';
import { CvsService } from '../cvs/cvs.service';
import { MatchResult } from './entities/match-result.entity';

@Injectable()
export class MatchService {
  constructor(
    private readonly ai: AiClient,
    private readonly cvs: CvsService,
    @InjectRepository(MatchResult) private readonly results: Repository<MatchResult>,
  ) {}

  /**
   * ST-11: Core checks ownership and parse status, then asks the AI Service,
   * which serves from Redis or calls OKF through the OKF Adapter (Design §3.4).
   */
  async get(studentId: string, cvVersionId: string, jobId: string) {
    const found = await this.cvs.findVersionWithOwner(cvVersionId, true);
    if (!found) throw new NotFoundException('CV version not found');
    if (found.studentId !== studentId) throw new ForbiddenException();
    const { parseStatus } = found.version;
    if (parseStatus === 'UPLOADED' || parseStatus === 'PARSING') return { status: 'PROCESSING' };
    if (parseStatus === 'FAILED') throw new ConflictException('CV parsing failed; upload the CV again');
    const result = await this.ai.post<Record<string, unknown>>('/internal/ai/match', { cvVersionId, jobId, userId: studentId });
    return { ...result, label: 'AI recommendation - decision support only' };
  }

  /** Latest successful OKF display score, or null when not computed yet (HR-06 sorting snapshot). */
  async latestScore(cvVersionId: string, jobId: string): Promise<number | null> {
    const match = await this.results.findOne({
      where: { cvVersionId, jobId, status: 'SUCCESS' }, order: { computedAt: 'DESC' },
    });
    return match?.displayScore ?? null;
  }
}
