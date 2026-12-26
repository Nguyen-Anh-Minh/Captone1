import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * 22 more dictionary skills with aliases and 33 ontology relations. Added in every environment, like 0009 / 0016.
 * 2026-12-26: the invented postings (and the companies that existed only to carry them) were removed from this file;
 * migration 0045 removes them from databases created before that day.
 */
type Rel = [string, string, 'IMPLIES' | 'SIMILAR' | 'PREREQUISITE', number];

const SKILLS: [name: string, category: string, aliases: string[]][] = [
 [
  "Unity",
  "Framework",
  [
   "unity3d",
   "unity engine"
  ]
 ],
 [
  "Business Analysis",
  "Domain",
  [
   "phân tích nghiệp vụ",
   "business analyst"
  ]
 ],
 [
  "Embedded Systems",
  "Domain",
  [
   "hệ thống nhúng",
   "lập trình nhúng",
   "embedded c"
  ]
 ],
 [
  "Motherboard Repair",
  "Domain",
  [
   "sửa mainboard",
   "sửa bo mạch",
   "motherboard diagnostics"
  ]
 ],
 [
  "Quality Control",
  "Domain",
  [
   "kiểm soát chất lượng",
   "qc sản phẩm"
  ]
 ],
 [
  "Hardware Testing",
  "Domain",
  [
   "kiểm thử phần cứng",
   "hardware validation"
  ]
 ],
 [
  "NLP",
  "Domain",
  [
   "natural language processing",
   "xử lý ngôn ngữ tự nhiên"
  ]
 ],
 [
  "Computer Vision",
  "Domain",
  [
   "thị giác máy tính",
   "xử lý ảnh"
  ]
 ],
 [
  "ETL",
  "Domain",
  [
   "data pipeline"
  ]
 ],
 [
  "Apache Spark",
  "Tool",
  [
   "spark",
   "pyspark"
  ]
 ],
 [
  "Airflow",
  "Tool",
  [
   "apache airflow"
  ]
 ],
 [
  "Network Security",
  "Domain",
  [
   "an ninh mạng",
   "bảo mật mạng",
   "cybersecurity"
  ]
 ],
 [
  "Penetration Testing",
  "Domain",
  [
   "pentest",
   "kiểm thử xâm nhập"
  ]
 ],
 [
  "SIEM",
  "Tool",
  [
   "splunk",
   "wazuh"
  ]
 ],
 [
  "Windows Server",
  "Tool",
  []
 ],
 [
  "Active Directory",
  "Tool",
  []
 ],
 [
  "Cisco",
  "Tool",
  [
   "ccna",
   "ccnp"
  ]
 ],
 [
  "Terraform",
  "Tool",
  [
   "infrastructure as code"
  ]
 ],
 [
  "Database Administration",
  "Domain",
  [
   "quản trị cơ sở dữ liệu",
   "dba"
  ]
 ],
 [
  "Product Management",
  "Domain",
  [
   "quản lý sản phẩm"
  ]
 ],
 [
  "CRM",
  "Tool",
  [
   "salesforce",
   "hubspot"
  ]
 ],
 [
  "Customer Success",
  "Domain",
  []
 ]
];
const EXTRA_ALIASES: [skill: string, alias: string][] = [
 [
  "Android",
  "android sdk"
 ],
 [
  "Android",
  "android app development"
 ],
 [
  "Mobile Development",
  "lập trình ứng dụng di động"
 ],
 [
  "Debugging",
  "mobile app debugging"
 ],
 [
  "OOP",
  "object-oriented programming"
 ]
];
const RELATIONS: Rel[] = [
 [
  "Unity",
  "C#",
  "PREREQUISITE",
  0.4
 ],
 [
  "Unity",
  "Mobile Development",
  "SIMILAR",
  0.3
 ],
 [
  "Business Analysis",
  "Communication",
  "IMPLIES",
  0.5
 ],
 [
  "Embedded Systems",
  "C",
  "PREREQUISITE",
  0.4
 ],
 [
  "Embedded Systems",
  "Electronics",
  "SIMILAR",
  0.4
 ],
 [
  "Motherboard Repair",
  "Hardware Troubleshooting",
  "IMPLIES",
  0.8
 ],
 [
  "Motherboard Repair",
  "Soldering",
  "IMPLIES",
  0.7
 ],
 [
  "Motherboard Repair",
  "Laptop Repair",
  "SIMILAR",
  0.5
 ],
 [
  "Electronics",
  "Motherboard Repair",
  "PREREQUISITE",
  0.3
 ],
 [
  "Hardware Testing",
  "Quality Control",
  "SIMILAR",
  0.4
 ],
 [
  "Hardware Testing",
  "Electronics",
  "PREREQUISITE",
  0.3
 ],
 [
  "NLP",
  "Machine Learning",
  "IMPLIES",
  0.8
 ],
 [
  "NLP",
  "Deep Learning",
  "IMPLIES",
  0.6
 ],
 [
  "Computer Vision",
  "Machine Learning",
  "IMPLIES",
  0.8
 ],
 [
  "Computer Vision",
  "Deep Learning",
  "IMPLIES",
  0.6
 ],
 [
  "ETL",
  "SQL",
  "IMPLIES",
  0.5
 ],
 [
  "Apache Spark",
  "ETL",
  "IMPLIES",
  0.6
 ],
 [
  "Airflow",
  "ETL",
  "IMPLIES",
  0.6
 ],
 [
  "Penetration Testing",
  "Network Security",
  "IMPLIES",
  0.8
 ],
 [
  "SIEM",
  "Network Security",
  "IMPLIES",
  0.6
 ],
 [
  "Networking",
  "Network Security",
  "PREREQUISITE",
  0.3
 ],
 [
  "Linux",
  "Network Security",
  "PREREQUISITE",
  0.2
 ],
 [
  "Windows Server",
  "Windows",
  "IMPLIES",
  0.6
 ],
 [
  "Active Directory",
  "Windows Server",
  "IMPLIES",
  0.6
 ],
 [
  "Cisco",
  "Networking",
  "IMPLIES",
  0.85
 ],
 [
  "Terraform",
  "CI/CD",
  "SIMILAR",
  0.3
 ],
 [
  "Terraform",
  "AWS",
  "SIMILAR",
  0.3
 ],
 [
  "Database Administration",
  "SQL",
  "IMPLIES",
  0.8
 ],
 [
  "Database Administration",
  "MySQL",
  "SIMILAR",
  0.4
 ],
 [
  "Product Management",
  "Business Analysis",
  "SIMILAR",
  0.4
 ],
 [
  "CRM",
  "Sales",
  "SIMILAR",
  0.3
 ],
 [
  "Customer Success",
  "Customer Service",
  "IMPLIES",
  0.6
 ],
 [
  "Customer Success",
  "Communication",
  "IMPLIES",
  0.5
 ]
];
const marks = (n: number) => Array(n).fill('?').join(', ');

export class DemoJobs3001794000000026 implements MigrationInterface {
  name = 'DemoJobs3001794000000026';

  async up(q: QueryRunner): Promise<void> {
    await q.query(`INSERT IGNORE INTO skills (canonical_name, category) VALUES ${SKILLS.map(() => '(?, ?)').join(', ')}`,
      SKILLS.flatMap(([name, category]) => [name, category]));
    for (const [name, , aliases] of SKILLS) {
      for (const alias of aliases) {
        await q.query(`INSERT IGNORE INTO skill_aliases (skill_id, alias) SELECT id, ? FROM skills WHERE canonical_name = ?`, [alias, name]);
      }
    }
    for (const [name, alias] of EXTRA_ALIASES) {
      await q.query(`INSERT IGNORE INTO skill_aliases (skill_id, alias) SELECT id, ? FROM skills WHERE canonical_name = ?`, [alias, name]);
    }
    for (const [a, b, relation, weight] of RELATIONS) {
      await q.query(
        `INSERT IGNORE INTO skill_relations (skill_id, related_skill_id, relation, weight)
         SELECT x.id, y.id, ?, ? FROM skills x JOIN skills y ON y.canonical_name = ? WHERE x.canonical_name = ?`,
        [relation, weight, b, a],
      );
    }
  }

  async down(q: QueryRunner): Promise<void> {
    for (const [a, b, relation] of RELATIONS) {
      await q.query(
        `DELETE r FROM skill_relations r JOIN skills x ON x.id = r.skill_id JOIN skills y ON y.id = r.related_skill_id
         WHERE x.canonical_name = ? AND y.canonical_name = ? AND r.relation = ? AND r.source = 'SEED'`, [a, b, relation]);
    }
    const aliases = [...SKILLS.flatMap(([, , al]) => al), ...EXTRA_ALIASES.map(([, alias]) => alias)];
    await q.query(`DELETE FROM skill_aliases WHERE alias IN (${marks(aliases.length)})`, aliases);
    const names = SKILLS.map(([name]) => name);
    await q.query(
      `DELETE FROM skills WHERE canonical_name IN (${marks(names.length)})
         AND id NOT IN (SELECT skill_id FROM student_skills) AND id NOT IN (SELECT skill_id FROM cv_skills)
         AND id NOT IN (SELECT skill_id FROM job_skills) AND id NOT IN (SELECT skill_id FROM skill_roadmap_items)
         AND id NOT IN (SELECT skill_id FROM skill_trends) AND id NOT IN (SELECT skill_id FROM skill_rubrics)
         AND id NOT IN (SELECT skill_id FROM skill_assessment_attempts) AND id NOT IN (SELECT skill_id FROM learning_progress)
         AND id NOT IN (SELECT skill_id FROM skill_learning_plans)
         AND id NOT IN (SELECT related_skill_id FROM skill_relations) AND id NOT IN (SELECT skill_id FROM skill_relations)`, names);
  }
}
