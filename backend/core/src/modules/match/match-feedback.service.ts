import { ConflictException, Injectable } from '@nestjs/common';
import { randomUUID } from 'crypto';
import { DataSource } from 'typeorm';
import { CvsService } from '../cvs/cvs.service';
import { ProfileService } from '../profile/profile.service';

export const MATCH_FEEDBACK_RATINGS = ['TOO_HIGH', 'ABOUT_RIGHT', 'TOO_LOW'] as const;
export type MatchFeedbackRating = (typeof MATCH_FEEDBACK_RATINGS)[number];

export interface MatchFeedbackView { jobId: string; rating: MatchFeedbackRating; note: string | null; updatedAt: Date }

/**
 * Student feedback on a match score (TC-JB-11, table ai_feedback, migration 0039). One feedback per student and match
 * result (the score of their CURRENT CV for that job); sending again replaces it. Feedback is read by Admins to review
 * the scoring; it never changes a score or a ranking.
 */
@Injectable()
export class MatchFeedbackService {
  constructor(private readonly ds: DataSource, private readonly profiles: ProfileService, private readonly cvs: CvsService) {}

  /** Latest successful match of the student's current CV for this job, or null. */
  private async currentMatchId(studentId: string, jobId: string): Promise<string | null> {
    const profile = await this.profiles.get(studentId);
    const cvVersionId = profile.cvSourceVersionId ?? await this.cvs.latestParsedVersionId(studentId);
    if (!cvVersionId) return null;
    const rows: { id: string }[] = await this.ds.query(
      `SELECT id FROM match_results WHERE cv_version_id = ? AND job_id = ? AND status = 'SUCCESS'
        ORDER BY computed_at DESC LIMIT 1`, [cvVersionId, jobId]);
    return rows[0]?.id ?? null;
  }

  async submit(studentId: string, jobId: string, rating: MatchFeedbackRating, note?: string): Promise<MatchFeedbackView> {
    const matchId = await this.currentMatchId(studentId, jobId);
    if (!matchId) throw new ConflictException('Tin này chưa có điểm phù hợp với CV hiện tại của bạn.');
    const text = note?.trim() ?? '';
    await this.ds.query(
      `INSERT INTO ai_feedback (id, user_id, result_type, result_id, job_id, rating, message, status, updated_at)
       VALUES (?, ?, 'MATCH', ?, ?, ?, ?, 'OPEN', UTC_TIMESTAMP(3))
       ON DUPLICATE KEY UPDATE rating = VALUES(rating), message = VALUES(message), status = 'OPEN', updated_at = UTC_TIMESTAMP(3)`,
      [randomUUID(), studentId, matchId, jobId, rating, text]);
    return { jobId, rating, note: text || null, updatedAt: new Date() };
  }

  /** The student's feedback on the current score of this job, or null. */
  async mine(studentId: string, jobId: string): Promise<MatchFeedbackView | null> {
    const matchId = await this.currentMatchId(studentId, jobId);
    if (!matchId) return null;
    const rows: { rating: MatchFeedbackRating; message: string; updatedAt: Date | null; createdAt: Date }[] = await this.ds.query(
      `SELECT rating, message, updated_at AS updatedAt, created_at AS createdAt FROM ai_feedback
        WHERE user_id = ? AND result_type = 'MATCH' AND result_id = ?`, [studentId, matchId]);
    const r = rows[0];
    return r ? { jobId, rating: r.rating, note: r.message || null, updatedAt: r.updatedAt ?? r.createdAt } : null;
  }
}
