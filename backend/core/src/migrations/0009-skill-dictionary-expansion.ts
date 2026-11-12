import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Expands the skill dictionary used to extract skills from CVs and job posts (AI SkillDictionary).
 * 0002 only had 25 skills, so most skills in real CVs (HTML, CSS, Vue.js, MongoDB, Photoshop, "Tiếng Anh"...)
 * were silently dropped and never reached the student profile.
 * Aliases may contain Vietnamese diacritics: the AI folds them (clean()), so "kỹ"/"kĩ", NFC/NFD all match.
 */
const SKILLS: [name: string, category: string][] = [
  // Languages
  ['HTML', 'Language'], ['CSS', 'Language'], ['PHP', 'Language'], ['Go', 'Language'], ['Kotlin', 'Language'],
  ['Swift', 'Language'], ['Dart', 'Language'], ['Ruby', 'Language'], ['C', 'Language'], ['Rust', 'Language'],
  ['Bash', 'Language'],
  // Frameworks / libraries
  ['Vue.js', 'Framework'], ['Angular', 'Framework'], ['Redux', 'Framework'], ['Tailwind CSS', 'Framework'],
  ['Bootstrap', 'Framework'], ['jQuery', 'Framework'], ['Sass', 'Framework'], ['React Native', 'Framework'],
  ['Flutter', 'Framework'], ['Express.js', 'Framework'], ['Laravel', 'Framework'], ['Django', 'Framework'],
  ['Flask', 'Framework'], ['FastAPI', 'Framework'], ['ASP.NET', 'Framework'], ['.NET', 'Framework'],
  ['Hibernate', 'Framework'], ['GraphQL', 'Framework'], ['REST API', 'Domain'],
  // Data stores
  ['MongoDB', 'Tool'], ['Redis', 'Tool'], ['SQL Server', 'Tool'], ['Oracle', 'Tool'], ['Firebase', 'Cloud'],
  ['SQLite', 'Tool'], ['Elasticsearch', 'Tool'],
  // DevOps / cloud / tools
  ['Kubernetes', 'Tool'], ['CI/CD', 'Domain'], ['Jenkins', 'Tool'], ['Nginx', 'Tool'], ['Azure', 'Cloud'],
  ['Google Cloud', 'Cloud'], ['GitHub', 'Tool'], ['GitLab', 'Tool'], ['Jira', 'Tool'], ['Postman', 'Tool'],
  ['Photoshop', 'Tool'], ['Illustrator', 'Tool'], ['Canva', 'Tool'], ['Power BI', 'Tool'], ['Tableau', 'Tool'],
  ['PowerPoint', 'Tool'], ['Microsoft Word', 'Tool'],
  // Testing
  ['Selenium', 'Tool'], ['Jest', 'Tool'], ['Unit Testing', 'Domain'], ['Manual Testing', 'Domain'],
  // Data / AI
  ['Pandas', 'Tool'], ['NumPy', 'Tool'], ['TensorFlow', 'Framework'], ['PyTorch', 'Framework'],
  ['Scikit-learn', 'Framework'], ['Deep Learning', 'Domain'], ['Data Analysis', 'Domain'],
  // Methods / CS
  ['Agile', 'Domain'], ['Scrum', 'Domain'], ['OOP', 'Domain'], ['Data Structures and Algorithms', 'Domain'],
  ['UI/UX Design', 'Domain'],
  // Business fields of the job board (Kế toán, Marketing, Logistics, Nhân sự, Kinh doanh)
  ['Accounting', 'Domain'], ['Auditing', 'Domain'], ['Digital Marketing', 'Domain'], ['SEO', 'Domain'],
  ['Content Marketing', 'Domain'], ['Google Ads', 'Tool'], ['Facebook Ads', 'Tool'], ['Sales', 'Domain'],
  ['Customer Service', 'Domain'], ['Import-Export', 'Domain'], ['Logistics', 'Domain'],
  ['Human Resources', 'Domain'], ['Recruitment', 'Domain'],
  // Soft skills / foreign languages
  ['Problem Solving', 'Soft skill'], ['Time Management', 'Soft skill'], ['Presentation', 'Soft skill'],
  ['Leadership', 'Soft skill'], ['Critical Thinking', 'Soft skill'], ['Japanese', 'Soft skill'],
  ['Korean', 'Soft skill'], ['Chinese', 'Soft skill'],
];

const ALIASES: [skill: string, alias: string][] = [
  // existing skills (0002)
  ['English', 'tiếng anh'], ['English', 'anh văn'], ['English', 'toeic'], ['English', 'ielts'],
  ['Teamwork', 'làm việc nhóm'], ['Teamwork', 'team work'], ['Communication', 'giao tiếp'],
  ['Excel', 'microsoft excel'], ['Networking', 'mạng máy tính'], ['Networking', 'computer networking'],
  ['Machine Learning', 'học máy'], ['React', 'react js'], ['NestJS', 'nest.js'], ['NestJS', 'nest js'],
  ['Next.js', 'next js'], ['C#', 'csharp'], ['MySQL', 'my sql'],
  // new skills
  ['HTML', 'html5'], ['CSS', 'css3'], ['Go', 'golang'], ['Bash', 'shell script'],
  ['Vue.js', 'vue'], ['Vue.js', 'vuejs'], ['Vue.js', 'vue js'], ['Angular', 'angularjs'],
  ['Redux', 'redux toolkit'], ['Tailwind CSS', 'tailwind'], ['Tailwind CSS', 'tailwindcss'],
  ['Express.js', 'express'], ['Express.js', 'expressjs'], ['ASP.NET', 'asp.net core'], ['ASP.NET', 'asp.net mvc'],
  ['.NET', 'dotnet'], ['.NET', '.net core'], ['REST API', 'restful api'], ['REST API', 'restful'],
  ['REST API', 'rest apis'], ['MongoDB', 'mongo'], ['SQL Server', 'mssql'], ['SQL Server', 'microsoft sql server'],
  ['SQL Server', 'ms sql'], ['Oracle', 'oracle database'], ['Kubernetes', 'k8s'], ['Azure', 'microsoft azure'],
  ['Google Cloud', 'gcp'], ['Google Cloud', 'google cloud platform'], ['Photoshop', 'adobe photoshop'],
  ['Illustrator', 'adobe illustrator'], ['Power BI', 'powerbi'], ['PowerPoint', 'microsoft powerpoint'],
  ['Microsoft Word', 'ms word'], ['Unit Testing', 'unit test'], ['Unit Testing', 'kiểm thử đơn vị'],
  ['Manual Testing', 'kiểm thử thủ công'], ['Manual Testing', 'manual test'], ['Scikit-learn', 'sklearn'],
  ['Scikit-learn', 'scikit learn'], ['Deep Learning', 'học sâu'], ['Data Analysis', 'phân tích dữ liệu'],
  ['OOP', 'lập trình hướng đối tượng'], ['OOP', 'object oriented programming'],
  ['Data Structures and Algorithms', 'cấu trúc dữ liệu và giải thuật'], ['Data Structures and Algorithms', 'dsa'],
  ['UI/UX Design', 'ui/ux'], ['UI/UX Design', 'ux/ui'], ['UI/UX Design', 'thiết kế ui/ux'],
  ['Accounting', 'kế toán'], ['Auditing', 'kiểm toán'], ['Digital Marketing', 'marketing online'],
  ['Digital Marketing', 'marketing số'], ['Content Marketing', 'content writing'], ['Content Marketing', 'viết content'],
  ['Sales', 'kỹ năng bán hàng'], ['Customer Service', 'chăm sóc khách hàng'], ['Import-Export', 'xuất nhập khẩu'],
  ['Human Resources', 'quản trị nhân sự'], ['Recruitment', 'tuyển dụng'], ['Problem Solving', 'giải quyết vấn đề'],
  ['Time Management', 'quản lý thời gian'], ['Presentation', 'thuyết trình'], ['Leadership', 'lãnh đạo'],
  ['Critical Thinking', 'tư duy phản biện'], ['Japanese', 'tiếng nhật'], ['Japanese', 'jlpt'],
  ['Korean', 'tiếng hàn'], ['Korean', 'topik'], ['Chinese', 'tiếng trung'], ['Chinese', 'hsk'],
];

const marks = (n: number) => Array(n).fill('?').join(', ');

export class SkillDictionaryExpansion1794000000009 implements MigrationInterface {
  name = 'SkillDictionaryExpansion1794000000009';

  async up(q: QueryRunner): Promise<void> {
    await q.query(
      `INSERT IGNORE INTO skills (canonical_name, category) VALUES ${SKILLS.map(() => '(?, ?)').join(', ')}`,
      SKILLS.flat(),
    );
    for (const [skill, alias] of ALIASES) {
      await q.query(
        `INSERT IGNORE INTO skill_aliases (skill_id, alias) SELECT id, ? FROM skills WHERE canonical_name = ?`,
        [alias, skill],
      );
    }
  }

  /** Removes the added aliases, and the added skills that nothing references yet (FKs have no cascade). */
  async down(q: QueryRunner): Promise<void> {
    const aliases = ALIASES.map(([, alias]) => alias);
    await q.query(`DELETE FROM skill_aliases WHERE alias IN (${marks(aliases.length)})`, aliases);
    const names = SKILLS.map(([name]) => name);
    await q.query(
      `DELETE FROM skills WHERE canonical_name IN (${marks(names.length)})
         AND id NOT IN (SELECT skill_id FROM student_skills)
         AND id NOT IN (SELECT skill_id FROM cv_skills)
         AND id NOT IN (SELECT skill_id FROM job_skills)
         AND id NOT IN (SELECT skill_id FROM skill_roadmap_items)
         AND id NOT IN (SELECT skill_id FROM skill_trends)`,
      names,
    );
  }
}
