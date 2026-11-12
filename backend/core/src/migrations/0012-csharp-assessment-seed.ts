import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * First assessment rubric: C# r1 (MVP question bank, 15 choice questions, 3 per level).
 * Content written for the capstone and still to be reviewed by the team/lecturer before real use.
 * A new question set = a new rubric version (csharp-r2), never an edit of r1: old attempts keep a snapshot.
 */
const RUBRIC = {
  code: 'csharp-r1', skill: 'C#', version: 1, passRatio: 0.6, minAnsweredRatio: 0.8,
  minQuestionsPerLevel: 3, maxConfidence: 0.9, timeLimitMinutes: 30, maxAttemptsPerDay: 3,
};

const COMPETENCIES: [code: string, name: string, level: number][] = [
  ['SYNTAX', 'Cú pháp, kiểu dữ liệu, điều kiện và vòng lặp', 1],
  ['COLLECTIONS_LINQ', 'Collections và LINQ', 2],
  ['OOP_EXCEPTIONS', 'Lập trình hướng đối tượng và xử lý exception', 3],
  ['ASYNC_GENERICS', 'Async/await và generics', 4],
  ['RUNTIME_DESIGN', 'Quản lý tài nguyên, đa luồng và cấu trúc ứng dụng', 5],
];

type Q = { competency: string; type: 'MCQ' | 'CODE_READING'; prompt: string; code?: string; options: [string, string, string, string]; answer: 'A' | 'B' | 'C' | 'D' };

const QUESTIONS: Q[] = [
  { competency: 'SYNTAX', type: 'CODE_READING', prompt: 'Giá trị của x sau khi chạy đoạn code là gì?', code: 'int x = 7 / 2;',
    options: ['3.5', '3', '4', 'Lỗi biên dịch'], answer: 'B' },
  { competency: 'SYNTAX', type: 'MCQ', prompt: 'Kiểu nào dưới đây là kiểu giá trị (value type) trong C#?',
    options: ['string', 'int[]', 'DateTime', 'object'], answer: 'C' },
  { competency: 'SYNTAX', type: 'CODE_READING', prompt: 'Đoạn code in ra gì?', code: 'for (int i = 0; i < 3; i++)\n    Console.Write(i);',
    options: ['012', '123', '0123', '12'], answer: 'A' },

  { competency: 'COLLECTIONS_LINQ', type: 'CODE_READING', prompt: 'Giá trị của r là gì?',
    code: 'var nums = new List<int> { 1, 2, 3, 4 };\nvar r = nums.Where(n => n % 2 == 0).Select(n => n * 10).ToList();',
    options: ['[10, 30]', '[20, 40]', '[2, 4]', '[10, 20, 30, 40]'], answer: 'B' },
  { competency: 'COLLECTIONS_LINQ', type: 'MCQ', prompt: 'Cần tra cứu phần tử theo khóa với thời gian trung bình O(1). Nên dùng collection nào?',
    options: ['List<T>', 'Dictionary<TKey, TValue>', 'LinkedList<T>', 'Queue<T>'], answer: 'B' },
  { competency: 'COLLECTIONS_LINQ', type: 'CODE_READING', prompt: 'Đoạn code in ra gì?',
    code: 'var nums = new List<int> { 1, 2, 3, 4 };\nvar q = nums.Where(n => n > 2);\nnums.Add(5);\nConsole.Write(q.Count());',
    options: ['2', '3', '4', 'Ném exception'], answer: 'B' },

  { competency: 'OOP_EXCEPTIONS', type: 'CODE_READING', prompt: 'Đoạn code in ra gì?',
    code: 'class A { public virtual string Name() => "A"; }\nclass B : A { public override string Name() => "B"; }\n\nA obj = new B();\nConsole.Write(obj.Name());',
    options: ['A', 'B', 'AB', 'Lỗi biên dịch'], answer: 'B' },
  { competency: 'OOP_EXCEPTIONS', type: 'MCQ', prompt: 'Từ khóa nào ngăn một class bị class khác kế thừa?',
    options: ['sealed', 'readonly', 'const', 'private'], answer: 'A' },
  { competency: 'OOP_EXCEPTIONS', type: 'CODE_READING', prompt: 'Đoạn code in ra gì?',
    code: 'try { throw new InvalidOperationException(); }\ncatch (ArgumentException) { Console.Write("A"); }\ncatch (Exception) { Console.Write("B"); }\nfinally { Console.Write("C"); }',
    options: ['AC', 'BC', 'C', 'ABC'], answer: 'B' },

  { competency: 'ASYNC_GENERICS', type: 'MCQ', prompt: 'Trong một phương thức async, `await` một Task chưa hoàn thành sẽ làm gì?',
    options: [
      'Chặn luồng hiện tại cho tới khi Task xong',
      'Trả quyền điều khiển cho nơi gọi, tiếp tục chạy phần sau khi Task hoàn thành',
      'Luôn chạy Task trên một luồng mới',
      'Biến phương thức thành đồng bộ',
    ], answer: 'B' },
  { competency: 'ASYNC_GENERICS', type: 'MCQ', prompt: 'Gọi `task.Result` (chờ đồng bộ) trên luồng giao diện WinForms/WPF có SynchronizationContext có thể gây ra điều gì?',
    options: ['Deadlock', 'Lỗi biên dịch', 'Task chạy song song nhanh hơn', 'Không ảnh hưởng gì'], answer: 'A' },
  { competency: 'ASYNC_GENERICS', type: 'MCQ', prompt: 'Ràng buộc `where T : IComparable<T>` nghĩa là gì?',
    options: ['T phải implement IComparable<T>', 'T phải là class', 'T phải có constructor không tham số', 'T phải là kiểu giá trị'], answer: 'A' },

  { competency: 'RUNTIME_DESIGN', type: 'MCQ', prompt: 'Mục đích chính của `using (var conn = new SqlConnection(...)) { ... }` là gì?',
    options: [
      'Gọi Dispose() khi ra khỏi khối, kể cả khi có exception',
      'Import namespace cho đoạn code',
      'Tự tạo connection pool mới',
      'Ngăn garbage collector thu hồi đối tượng',
    ], answer: 'A' },
  { competency: 'RUNTIME_DESIGN', type: 'MCQ', prompt: 'Nhiều luồng cùng tăng một biến đếm dùng chung kiểu int. Cách nào an toàn và gọn nhất?',
    options: ['count++', 'Interlocked.Increment(ref count)', 'Khai báo volatile rồi count++', 'Đổi biến thành static'], answer: 'B' },
  { competency: 'RUNTIME_DESIGN', type: 'MCQ', prompt: 'Trong ASP.NET Core, `AddDbContext` đăng ký DbContext với lifetime mặc định nào?',
    options: ['Singleton', 'Scoped', 'Transient', 'Static'], answer: 'B' },
];

export class CsharpAssessmentSeed1794000000012 implements MigrationInterface {
  name = 'CsharpAssessmentSeed1794000000012';

  async up(q: QueryRunner): Promise<void> {
    const [skill] = await q.query(`SELECT id FROM skills WHERE canonical_name = ?`, [RUBRIC.skill]);
    if (!skill) return; // dictionary without C#: nothing to seed
    await q.query(
      `INSERT INTO skill_rubrics (skill_id, code, version, status, pass_ratio, min_answered_ratio, min_questions_per_level,
         max_confidence, time_limit_minutes, max_attempts_per_day) VALUES (?, ?, ?, 'ACTIVE', ?, ?, ?, ?, ?, ?)`,
      [skill.id, RUBRIC.code, RUBRIC.version, RUBRIC.passRatio, RUBRIC.minAnsweredRatio, RUBRIC.minQuestionsPerLevel,
        RUBRIC.maxConfidence, RUBRIC.timeLimitMinutes, RUBRIC.maxAttemptsPerDay],
    );
    const [rubric] = await q.query(`SELECT id FROM skill_rubrics WHERE code = ?`, [RUBRIC.code]);
    for (const [code, name, level] of COMPETENCIES) {
      await q.query(`INSERT INTO skill_competencies (rubric_id, code, name, level) VALUES (?, ?, ?, ?)`, [rubric.id, code, name, level]);
    }
    const competencies: { id: number; code: string }[] = await q.query(`SELECT id, code FROM skill_competencies WHERE rubric_id = ?`, [rubric.id]);
    const competencyId = new Map(competencies.map((c) => [c.code, c.id]));
    let order = 0;
    for (const item of QUESTIONS) {
      order += 1;
      const options = item.options.map((text, i) => ({ key: 'ABCD'[i], text }));
      await q.query(
        `INSERT INTO assessment_questions (rubric_id, competency_id, type, prompt, code_snippet, options, answer_key, max_points, display_order)
         VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?)`,
        [rubric.id, competencyId.get(item.competency), item.type, item.prompt, item.code ?? null, JSON.stringify(options), item.answer, order],
      );
    }
  }

  /** Removes the seed only while no student has an attempt on it (attempt history is never deleted). */
  async down(q: QueryRunner): Promise<void> {
    await q.query(
      `DELETE FROM skill_rubrics WHERE code = ? AND id NOT IN (SELECT rubric_id FROM skill_assessment_attempts)`,
      [RUBRIC.code],
    );
  }
}
