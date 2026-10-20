-- Seed: skill dictionary + aliases (extend as needed)
INSERT INTO skills (canonical_name, category) VALUES
 ('Python','Language'),('JavaScript','Language'),('TypeScript','Language'),('Java','Language'),('C#','Language'),('C++','Language'),
 ('SQL','Language'),('React','Framework'),('Next.js','Framework'),('Node.js','Framework'),('NestJS','Framework'),('Spring Boot','Framework'),
 ('Docker','Tool'),('Git','Tool'),('Linux','Tool'),('AWS','Cloud'),('Networking','Domain'),('Machine Learning','Domain'),
 ('Communication','Soft skill'),('Teamwork','Soft skill'),('English','Soft skill'),('Excel','Tool'),('Figma','Tool'),('PostgreSQL','Tool')
ON CONFLICT DO NOTHING;
INSERT INTO skill_aliases (skill_id, alias) SELECT id, a FROM skills s JOIN (VALUES
 ('JavaScript','js'),('JavaScript','javascript'),('TypeScript','ts'),('React','reactjs'),('React','react.js'),('Node.js','nodejs'),
 ('Node.js','node js'),('Next.js','nextjs'),('PostgreSQL','postgres'),('C#','c sharp'),('Machine Learning','ml'),
 ('Excel','ms excel'),('Spring Boot','springboot'),('AWS','amazon web services')) v(n,a) ON s.canonical_name = v.n
ON CONFLICT DO NOTHING;

-- Development admin account (bcrypt via pgcrypto, compatible with bcryptjs). CHANGE THE PASSWORD.
INSERT INTO users (email, password_hash, role_id, full_name, status)
VALUES ('admin@sscip.local', crypt('Admin@12345', gen_salt('bf', 10)), 3, 'Administrator', 'ACTIVE')
ON CONFLICT (email) DO NOTHING;
