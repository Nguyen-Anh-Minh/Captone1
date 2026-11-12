import type { SkillLevel, TargetLevelSource } from '@/types/skill-level';
import { formatDate } from './format';

export type SkillLevelTone = 'success' | 'match' | 'neutral' | 'score';

/** Label for a level: "Chưa đánh giá" is never written as 0/5; a declared level never reads as verified. */
export function skillLevelLabel(level: SkillLevel): { text: string; tone: SkillLevelTone; hint: string } {
  if (level.status === 'ASSESSED') {
    const when = level.assessedAt ? ` · ${formatDate(level.assessedAt)}` : '';
    return {
      text: `Đã đánh giá ${level.value}/5${when}`,
      // Level 0 = assessed but below Level 1: not a success colour.
      tone: level.value === 0 ? 'score' : 'success',
      hint: level.value === 0 ? 'Đã làm bài đánh giá nhưng chưa đạt tiêu chí Level 1.' : 'Kết quả từ bài đánh giá gần nhất.',
    };
  }
  if (level.status === 'SELF_REPORTED') {
    return {
      text: `${level.source === 'SELF_REPORTED' ? 'Tự khai báo' : 'Chưa xác minh'} ${level.value}/5`,
      tone: 'neutral',
      hint: 'Mức này chưa được kiểm tra bằng bài đánh giá.',
    };
  }
  return {
    text: 'Chưa đánh giá',
    tone: 'match',
    hint: level.source === 'CV_DETECTED' ? 'Có trong CV, chưa có kết quả đánh giá trình độ.' : 'Chưa có trong hồ sơ.',
  };
}

/** Confidence 0–1 in plain words, without pretending to more precision than the bank has. */
export function confidenceLabel(confidence: number | null): string | null {
  if (confidence === null) return null;
  if (confidence >= 0.75) return 'Độ tin cậy khá';
  if (confidence >= 0.5) return 'Độ tin cậy trung bình';
  return 'Độ tin cậy thấp';
}

export function targetLevelLabel(target: number, source: TargetLevelSource): string {
  return `${target}/5 ${source === 'JOB_REQUIREMENT' ? '(theo tin tuyển dụng)' : '(ước tính)'}`;
}
