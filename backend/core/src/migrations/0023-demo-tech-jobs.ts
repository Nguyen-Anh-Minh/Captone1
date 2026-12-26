import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Dictionary skills of the IT, laptop/PC and mobile groups (23 skills with aliases, 43 ontology relations) so OKF
 * links Android ↔ iOS ↔ Flutter through "Mobile Development". Added in every environment, like 0009 / 0016.
 * 2026-12-26: the invented postings (and the companies that existed only to carry them) were removed from this file;
 * migration 0045 removes them from databases created before that day.
 */
type Rel = [string, string, 'IMPLIES' | 'SIMILAR' | 'PREREQUISITE', number];

const SKILLS: [name: string, category: string, aliases: string[]][] = [
  [
    "Mobile Development",
    "Domain",
    [
      "mobile app development",
      "phát triển ứng dụng di động",
      "lập trình di động"
    ]
  ],
  [
    "Android",
    "Domain",
    [
      "android development",
      "lập trình android",
      "android app"
    ]
  ],
  [
    "iOS",
    "Domain",
    [
      "ios development",
      "lập trình ios",
      "ios app"
    ]
  ],
  [
    "Android Studio",
    "Tool",
    []
  ],
  [
    "Xcode",
    "Tool",
    []
  ],
  [
    "Jetpack Compose",
    "Framework",
    []
  ],
  [
    "SwiftUI",
    "Framework",
    []
  ],
  [
    "UIKit",
    "Framework",
    [
      "cocoa touch",
      "cocoatouch"
    ]
  ],
  [
    "Mobile UI",
    "Domain",
    [
      "mobile ui design",
      "ui mobile",
      "giao diện di động"
    ]
  ],
  [
    "Mobile Testing",
    "Domain",
    [
      "mobile app testing",
      "kiểm thử ứng dụng di động",
      "test app mobile"
    ]
  ],
  [
    "Appium",
    "Tool",
    []
  ],
  [
    "JSON",
    "Domain",
    []
  ],
  [
    "Debugging",
    "Domain",
    [
      "debug",
      "gỡ lỗi",
      "debugging mobile app"
    ]
  ],
  [
    "Computer Hardware",
    "Domain",
    [
      "phần cứng máy tính",
      "pc hardware",
      "lắp ráp máy tính"
    ]
  ],
  [
    "Laptop Repair",
    "Domain",
    [
      "sửa chữa laptop",
      "sửa laptop"
    ]
  ],
  [
    "Hardware Troubleshooting",
    "Domain",
    [
      "chẩn đoán lỗi phần cứng",
      "device diagnostics",
      "chẩn đoán thiết bị"
    ]
  ],
  [
    "Smartphone Repair",
    "Domain",
    [
      "sửa chữa điện thoại",
      "sửa chữa smartphone",
      "sửa điện thoại"
    ]
  ],
  [
    "Soldering",
    "Domain",
    [
      "hàn linh kiện",
      "hàn mạch",
      "hàn chip"
    ]
  ],
  [
    "Electronics",
    "Domain",
    [
      "điện tử viễn thông",
      "kỹ thuật điện tử"
    ]
  ],
  [
    "Windows",
    "Tool",
    [
      "windows 10",
      "windows 11",
      "cài đặt windows"
    ]
  ],
  [
    "macOS",
    "Tool",
    [
      "mac os"
    ]
  ],
  [
    "Technical Support",
    "Domain",
    [
      "hỗ trợ kỹ thuật",
      "it support",
      "helpdesk",
      "it helpdesk"
    ]
  ],
  [
    "Presales",
    "Domain",
    [
      "tiền bán hàng",
      "pre-sales"
    ]
  ]
];
const RELATIONS: Rel[] = [
  [
    "Android",
    "Mobile Development",
    "IMPLIES",
    0.85
  ],
  [
    "iOS",
    "Mobile Development",
    "IMPLIES",
    0.85
  ],
  [
    "Flutter",
    "Mobile Development",
    "IMPLIES",
    0.8
  ],
  [
    "React Native",
    "Mobile Development",
    "IMPLIES",
    0.8
  ],
  [
    "Jetpack Compose",
    "Android",
    "IMPLIES",
    0.8
  ],
  [
    "Jetpack Compose",
    "Kotlin",
    "IMPLIES",
    0.75
  ],
  [
    "Android Studio",
    "Android",
    "IMPLIES",
    0.5
  ],
  [
    "SwiftUI",
    "iOS",
    "IMPLIES",
    0.8
  ],
  [
    "SwiftUI",
    "Swift",
    "IMPLIES",
    0.75
  ],
  [
    "UIKit",
    "iOS",
    "IMPLIES",
    0.85
  ],
  [
    "UIKit",
    "Swift",
    "IMPLIES",
    0.6
  ],
  [
    "Xcode",
    "iOS",
    "IMPLIES",
    0.5
  ],
  [
    "Android",
    "Mobile UI",
    "IMPLIES",
    0.5
  ],
  [
    "iOS",
    "Mobile UI",
    "IMPLIES",
    0.5
  ],
  [
    "Flutter",
    "Mobile UI",
    "IMPLIES",
    0.5
  ],
  [
    "Android",
    "Debugging",
    "IMPLIES",
    0.4
  ],
  [
    "iOS",
    "Debugging",
    "IMPLIES",
    0.4
  ],
  [
    "Android",
    "iOS",
    "SIMILAR",
    0.4
  ],
  [
    "Jetpack Compose",
    "SwiftUI",
    "SIMILAR",
    0.5
  ],
  [
    "Android Studio",
    "Xcode",
    "SIMILAR",
    0.4
  ],
  [
    "Android",
    "Flutter",
    "SIMILAR",
    0.35
  ],
  [
    "iOS",
    "Flutter",
    "SIMILAR",
    0.35
  ],
  [
    "Kotlin",
    "Android",
    "PREREQUISITE",
    0.35
  ],
  [
    "Java",
    "Android",
    "PREREQUISITE",
    0.3
  ],
  [
    "Swift",
    "iOS",
    "PREREQUISITE",
    0.35
  ],
  [
    "REST API",
    "JSON",
    "IMPLIES",
    0.6
  ],
  [
    "Appium",
    "Mobile Testing",
    "IMPLIES",
    0.75
  ],
  [
    "Mobile Testing",
    "Manual Testing",
    "IMPLIES",
    0.6
  ],
  [
    "Selenium",
    "Appium",
    "SIMILAR",
    0.4
  ],
  [
    "Laptop Repair",
    "Computer Hardware",
    "IMPLIES",
    0.8
  ],
  [
    "Laptop Repair",
    "Hardware Troubleshooting",
    "IMPLIES",
    0.7
  ],
  [
    "Smartphone Repair",
    "Hardware Troubleshooting",
    "IMPLIES",
    0.7
  ],
  [
    "Smartphone Repair",
    "Soldering",
    "IMPLIES",
    0.5
  ],
  [
    "Computer Hardware",
    "Hardware Troubleshooting",
    "IMPLIES",
    0.5
  ],
  [
    "Laptop Repair",
    "Smartphone Repair",
    "SIMILAR",
    0.5
  ],
  [
    "Windows",
    "macOS",
    "SIMILAR",
    0.4
  ],
  [
    "Electronics",
    "Smartphone Repair",
    "PREREQUISITE",
    0.3
  ],
  [
    "Electronics",
    "Soldering",
    "PREREQUISITE",
    0.3
  ],
  [
    "Computer Hardware",
    "Laptop Repair",
    "PREREQUISITE",
    0.3
  ],
  [
    "Technical Support",
    "Customer Service",
    "IMPLIES",
    0.5
  ],
  [
    "Technical Support",
    "Windows",
    "IMPLIES",
    0.4
  ],
  [
    "Presales",
    "Sales",
    "IMPLIES",
    0.6
  ],
  [
    "Presales",
    "Technical Support",
    "SIMILAR",
    0.4
  ]
];
const marks = (n: number) => Array(n).fill('?').join(', ');

export class DemoTechJobs1794000000023 implements MigrationInterface {
  name = 'DemoTechJobs1794000000023';

  async up(q: QueryRunner): Promise<void> {
    // Dictionary + ontology are reference data: added in every environment, like 0009 / 0016.
    await q.query(`INSERT IGNORE INTO skills (canonical_name, category) VALUES ${SKILLS.map(() => '(?, ?)').join(', ')}`,
      SKILLS.flatMap(([name, category]) => [name, category]));
    for (const [name, , aliases] of SKILLS) {
      for (const alias of aliases) {
        await q.query(`INSERT IGNORE INTO skill_aliases (skill_id, alias) SELECT id, ? FROM skills WHERE canonical_name = ?`, [alias, name]);
      }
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
    const aliases = SKILLS.flatMap(([, , al]) => al);
    await q.query(`DELETE FROM skill_aliases WHERE alias IN (${marks(aliases.length)})`, aliases);
    const names = SKILLS.map(([name]) => name);
    await q.query(
      `DELETE FROM skills WHERE canonical_name IN (${marks(names.length)})
         AND id NOT IN (SELECT skill_id FROM student_skills)
         AND id NOT IN (SELECT skill_id FROM cv_skills)
         AND id NOT IN (SELECT skill_id FROM job_skills)
         AND id NOT IN (SELECT skill_id FROM skill_roadmap_items)
         AND id NOT IN (SELECT skill_id FROM skill_trends)
         AND id NOT IN (SELECT skill_id FROM skill_rubrics)
         AND id NOT IN (SELECT skill_id FROM skill_assessment_attempts)
         AND id NOT IN (SELECT skill_id FROM learning_progress)
         AND id NOT IN (SELECT skill_id FROM skill_learning_plans)
         AND id NOT IN (SELECT related_skill_id FROM skill_relations)
         AND id NOT IN (SELECT skill_id FROM skill_relations)`, names);
  }
}
