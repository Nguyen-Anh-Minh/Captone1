import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Skill ontology for OKF (docs/VERIFIED_HIRING_PLAN.md §3.1). One row = a directed relation between two skills:
 * - IMPLIES:      knowing A means knowing B to a degree (Next.js ⇒ React, MySQL ⇒ SQL). weight = how much.
 * - SIMILAR:      A and B are interchangeable to a degree (MySQL ~ PostgreSQL). Read in both directions.
 * - PREREQUISITE: A is the foundation of B (JavaScript → React): a little credit when B is asked and only A is known.
 * Seeded by name from the skill dictionary (0002, 0009); unknown names are skipped. Core owns the table, the AI
 * Service (OKF) only reads it.
 */
type Rel = [string, string, 'IMPLIES' | 'SIMILAR' | 'PREREQUISITE', number];

const IMPLIES = (pairs: [string, string, number?][]): Rel[] => pairs.map(([a, b, w]) => [a, b, 'IMPLIES', w ?? 0.8]);
const SIMILAR = (pairs: [string, string, number][]): Rel[] => pairs.map(([a, b, w]) => [a, b, 'SIMILAR', w]);
const PREREQ = (pairs: [string, string, number?][]): Rel[] => pairs.map(([a, b, w]) => [a, b, 'PREREQUISITE', w ?? 0.3]);

export const RELATIONS: Rel[] = [
  ...IMPLIES([
    ['Next.js', 'React', 0.85], ['React Native', 'React', 0.7], ['Redux', 'React', 0.6], ['React', 'JavaScript', 0.75],
    ['Vue.js', 'JavaScript', 0.75], ['Angular', 'TypeScript', 0.7], ['Angular', 'JavaScript', 0.7], ['jQuery', 'JavaScript', 0.5],
    ['TypeScript', 'JavaScript', 0.85], ['Node.js', 'JavaScript', 0.8], ['Express.js', 'Node.js', 0.85],
    ['NestJS', 'Node.js', 0.85], ['NestJS', 'TypeScript', 0.75], ['Next.js', 'JavaScript', 0.7],
    ['Tailwind CSS', 'CSS', 0.7], ['Bootstrap', 'CSS', 0.6], ['Sass', 'CSS', 0.8], ['CSS', 'HTML', 0.6],
    ['Spring Boot', 'Java', 0.85], ['Hibernate', 'Java', 0.7], ['Kotlin', 'OOP', 0.6], ['Java', 'OOP', 0.7], ['C#', 'OOP', 0.7],
    ['ASP.NET', 'C#', 0.85], ['.NET', 'C#', 0.8], ['ASP.NET', '.NET', 0.9], ['Laravel', 'PHP', 0.85],
    ['Django', 'Python', 0.85], ['Flask', 'Python', 0.8], ['FastAPI', 'Python', 0.8], ['Pandas', 'Python', 0.7],
    ['NumPy', 'Python', 0.7], ['Flutter', 'Dart', 0.85],
    ['Express.js', 'REST API', 0.7], ['NestJS', 'REST API', 0.75], ['Spring Boot', 'REST API', 0.75],
    ['ASP.NET', 'REST API', 0.7], ['FastAPI', 'REST API', 0.75], ['Django', 'REST API', 0.6], ['Laravel', 'REST API', 0.6],
    ['MySQL', 'SQL', 0.85], ['PostgreSQL', 'SQL', 0.85], ['SQL Server', 'SQL', 0.85], ['Oracle', 'SQL', 0.85], ['SQLite', 'SQL', 0.7],
    ['Kubernetes', 'Docker', 0.7], ['Jenkins', 'CI/CD', 0.8], ['GitLab', 'CI/CD', 0.5], ['GitHub', 'Git', 0.8], ['GitLab', 'Git', 0.8],
    ['TensorFlow', 'Machine Learning', 0.75], ['PyTorch', 'Machine Learning', 0.75], ['Scikit-learn', 'Machine Learning', 0.8],
    ['Deep Learning', 'Machine Learning', 0.85], ['TensorFlow', 'Deep Learning', 0.7], ['PyTorch', 'Deep Learning', 0.7],
    ['TensorFlow', 'Python', 0.6], ['PyTorch', 'Python', 0.6], ['Scikit-learn', 'Python', 0.6],
    ['Pandas', 'Data Analysis', 0.7], ['Power BI', 'Data Analysis', 0.7], ['Tableau', 'Data Analysis', 0.7],
    ['Excel', 'Data Analysis', 0.4], ['Machine Learning', 'Data Analysis', 0.5],
    ['Jest', 'Unit Testing', 0.8], ['Selenium', 'Manual Testing', 0.4], ['Scrum', 'Agile', 0.85], ['Jira', 'Agile', 0.4],
    ['Figma', 'UI/UX Design', 0.6], ['Google Ads', 'Digital Marketing', 0.7], ['Facebook Ads', 'Digital Marketing', 0.7],
    ['SEO', 'Digital Marketing', 0.7], ['Content Marketing', 'Digital Marketing', 0.7], ['Recruitment', 'Human Resources', 0.7],
    ['Auditing', 'Accounting', 0.7], ['Leadership', 'Teamwork', 0.5], ['Presentation', 'Communication', 0.6],
    ['Data Structures and Algorithms', 'Problem Solving', 0.6], ['Bash', 'Linux', 0.6],
  ]),
  ...SIMILAR([
    ['MySQL', 'PostgreSQL', 0.7], ['MySQL', 'SQL Server', 0.6], ['PostgreSQL', 'SQL Server', 0.6], ['Oracle', 'SQL Server', 0.6],
    ['MySQL', 'SQLite', 0.6], ['MongoDB', 'Firebase', 0.4], ['React', 'Vue.js', 0.5], ['React', 'Angular', 0.4],
    ['Vue.js', 'Angular', 0.5], ['AWS', 'Azure', 0.6], ['AWS', 'Google Cloud', 0.6], ['Azure', 'Google Cloud', 0.6],
    ['Java', 'C#', 0.5], ['Java', 'Kotlin', 0.6], ['Spring Boot', 'ASP.NET', 0.4], ['Express.js', 'NestJS', 0.6],
    ['Django', 'Flask', 0.6], ['Flask', 'FastAPI', 0.7], ['Django', 'FastAPI', 0.5], ['GitHub', 'GitLab', 0.8],
    ['TensorFlow', 'PyTorch', 0.8], ['Power BI', 'Tableau', 0.8], ['Photoshop', 'Illustrator', 0.6], ['Canva', 'Photoshop', 0.4],
    ['React Native', 'Flutter', 0.5], ['Swift', 'Kotlin', 0.4], ['Bootstrap', 'Tailwind CSS', 0.7], ['Laravel', 'Django', 0.3],
    ['Google Ads', 'Facebook Ads', 0.6], ['Sales', 'Customer Service', 0.4], ['Import-Export', 'Logistics', 0.5],
    ['C', 'C++', 0.6], ['Jenkins', 'GitLab', 0.4],
  ]),
  ...PREREQ([
    ['JavaScript', 'React'], ['JavaScript', 'Vue.js'], ['JavaScript', 'Angular'], ['JavaScript', 'Node.js'],
    ['JavaScript', 'TypeScript', 0.4], ['HTML', 'React', 0.15], ['Python', 'Django'], ['Python', 'Flask'], ['Python', 'FastAPI'],
    ['Python', 'Machine Learning', 0.25], ['Java', 'Spring Boot'], ['C#', 'ASP.NET'], ['PHP', 'Laravel'], ['Dart', 'Flutter'],
    ['SQL', 'MySQL', 0.5], ['SQL', 'PostgreSQL', 0.5], ['SQL', 'SQL Server', 0.5], ['Docker', 'Kubernetes'],
    ['Git', 'GitHub', 0.5], ['Machine Learning', 'Deep Learning'], ['Data Analysis', 'Machine Learning', 0.2],
    ['Node.js', 'Express.js', 0.4], ['Node.js', 'NestJS', 0.35], ['Manual Testing', 'Selenium', 0.25],
  ]),
];

export class SkillOntology1794000000016 implements MigrationInterface {
  name = 'SkillOntology1794000000016';

  async up(q: QueryRunner): Promise<void> {
    await q.query(`CREATE TABLE skill_relations (
      id INT AUTO_INCREMENT PRIMARY KEY,
      skill_id INT NOT NULL,
      related_skill_id INT NOT NULL,
      relation VARCHAR(12) NOT NULL CHECK (relation IN ('IMPLIES','SIMILAR','PREREQUISITE')),
      weight DECIMAL(3,2) NOT NULL CHECK (weight > 0 AND weight <= 1),
      source VARCHAR(10) NOT NULL DEFAULT 'SEED' CHECK (source IN ('SEED','ADMIN')),
      created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
      UNIQUE KEY ux_skill_relations_pair (skill_id, related_skill_id, relation),
      CONSTRAINT ck_skill_relations_not_self CHECK (skill_id <> related_skill_id),
      CONSTRAINT fk_skill_relations_skill FOREIGN KEY (skill_id) REFERENCES skills(id) ON DELETE CASCADE,
      CONSTRAINT fk_skill_relations_related FOREIGN KEY (related_skill_id) REFERENCES skills(id) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci`);
    for (const [a, b, relation, weight] of RELATIONS) {
      await q.query(
        `INSERT IGNORE INTO skill_relations (skill_id, related_skill_id, relation, weight)
         SELECT x.id, y.id, ?, ? FROM skills x JOIN skills y ON y.canonical_name = ? WHERE x.canonical_name = ?`,
        [relation, weight, b, a],
      );
    }
  }

  async down(q: QueryRunner): Promise<void> {
    await q.query(`DROP TABLE IF EXISTS skill_relations`);
  }
}
