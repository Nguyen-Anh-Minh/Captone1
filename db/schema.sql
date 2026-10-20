-- SSCIP database schema (Design Document v2.0, section 1.3)
-- PostgreSQL 16 + pgvector. Embedding dimension 768 is [TO BE CONFIRMED] with the chosen model.
CREATE EXTENSION IF NOT EXISTS vector;
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- ===== Identity
CREATE TABLE roles (
  id SMALLINT PRIMARY KEY,
  code VARCHAR(20) NOT NULL UNIQUE,
  description VARCHAR(255)
);
INSERT INTO roles (id, code, description) VALUES
  (1,'STUDENT','Student / job seeker'),(2,'BUSINESS','Business / HR recruiter'),(3,'ADMIN','Administrator');

CREATE TABLE users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email VARCHAR(254) NOT NULL UNIQUE,
  password_hash VARCHAR(255),
  google_sub VARCHAR(64) UNIQUE,
  role_id SMALLINT NOT NULL REFERENCES roles(id),
  full_name VARCHAR(150) NOT NULL,
  phone VARCHAR(20),
  status VARCHAR(20) NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('PENDING','ACTIVE','LOCKED')),
  last_login_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX ix_users_role_status ON users(role_id, status);

CREATE TABLE refresh_tokens (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash VARCHAR(255) NOT NULL UNIQUE,
  expires_at TIMESTAMPTZ NOT NULL,
  revoked_at TIMESTAMPTZ
);

-- ===== Student profile
CREATE TABLE student_profiles (
  user_id UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  headline VARCHAR(200),
  field VARCHAR(120),
  location VARCHAR(120),
  summary TEXT,
  ai_consent_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE educations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id UUID NOT NULL REFERENCES student_profiles(user_id) ON DELETE CASCADE,
  institution VARCHAR(200) NOT NULL, degree VARCHAR(150), major VARCHAR(150),
  start_date DATE, end_date DATE, gpa NUMERIC(3,2)
);
CREATE TABLE projects (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id UUID NOT NULL REFERENCES student_profiles(user_id) ON DELETE CASCADE,
  name VARCHAR(200) NOT NULL, role VARCHAR(120), description TEXT, url VARCHAR(500),
  start_date DATE, end_date DATE
);
CREATE TABLE certifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id UUID NOT NULL REFERENCES student_profiles(user_id) ON DELETE CASCADE,
  name VARCHAR(200) NOT NULL, issuer VARCHAR(150), issued_on DATE, credential_url VARCHAR(500)
);

-- ===== Skills
CREATE TABLE skills (
  id SERIAL PRIMARY KEY,
  canonical_name VARCHAR(120) NOT NULL UNIQUE,
  category VARCHAR(60),
  is_active BOOLEAN NOT NULL DEFAULT true
);
CREATE TABLE skill_aliases (
  id SERIAL PRIMARY KEY,
  skill_id INT NOT NULL REFERENCES skills(id) ON DELETE CASCADE,
  alias VARCHAR(120) NOT NULL UNIQUE,
  source VARCHAR(20) NOT NULL DEFAULT 'SEED' CHECK (source IN ('SEED','ADMIN','AUTO'))
);
CREATE TABLE student_skills (
  student_id UUID NOT NULL REFERENCES student_profiles(user_id) ON DELETE CASCADE,
  skill_id INT NOT NULL REFERENCES skills(id),
  proficiency SMALLINT NOT NULL CHECK (proficiency BETWEEN 1 AND 5),
  years NUMERIC(3,1),
  PRIMARY KEY (student_id, skill_id)
);

-- ===== CV
CREATE TABLE cvs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id UUID NOT NULL REFERENCES student_profiles(user_id) ON DELETE CASCADE,
  name VARCHAR(120) NOT NULL,
  is_default BOOLEAN NOT NULL DEFAULT false,
  deleted_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE cv_versions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  cv_id UUID NOT NULL REFERENCES cvs(id) ON DELETE CASCADE,
  version_no INT NOT NULL,
  storage_key VARCHAR(500) NOT NULL,
  mime_type VARCHAR(100) NOT NULL,
  file_size INT NOT NULL,
  checksum CHAR(64) NOT NULL,
  parse_status VARCHAR(20) NOT NULL DEFAULT 'UPLOADED' CHECK (parse_status IN ('UPLOADED','PARSING','PARSED','FAILED')),
  parse_error VARCHAR(500),
  parsed_data JSONB,
  embedding VECTOR(768),
  embedding_model VARCHAR(80),
  ats_score SMALLINT,
  uploaded_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  parsed_at TIMESTAMPTZ,
  UNIQUE (cv_id, version_no)
);
CREATE INDEX ix_cv_versions_pending ON cv_versions(parse_status) WHERE parse_status IN ('UPLOADED','PARSING');
CREATE TABLE cv_skills (
  cv_version_id UUID NOT NULL REFERENCES cv_versions(id) ON DELETE CASCADE,
  skill_id INT NOT NULL REFERENCES skills(id),
  evidence VARCHAR(300),
  confidence NUMERIC(4,3),
  confirmed_by_user BOOLEAN NOT NULL DEFAULT false,
  PRIMARY KEY (cv_version_id, skill_id)
);
CREATE INDEX ix_cv_skills_skill ON cv_skills(skill_id);

-- ===== Company & jobs
CREATE TABLE companies (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_user_id UUID NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
  name VARCHAR(200) NOT NULL, industry VARCHAR(120), size_range VARCHAR(30), location VARCHAR(150),
  website VARCHAR(300), description TEXT, logo_key VARCHAR(500),
  verification_status VARCHAR(20) NOT NULL DEFAULT 'PENDING' CHECK (verification_status IN ('PENDING','VERIFIED','REJECTED'))
);
CREATE TABLE job_postings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  title VARCHAR(200) NOT NULL,
  job_type VARCHAR(20) NOT NULL CHECK (job_type IN ('INTERNSHIP','FRESHER','PART_TIME')),
  field VARCHAR(120) NOT NULL,
  location VARCHAR(150) NOT NULL,
  is_remote BOOLEAN NOT NULL DEFAULT false,
  salary_min INT, salary_max INT,
  description TEXT NOT NULL, requirements TEXT NOT NULL, benefits TEXT,
  experience_months SMALLINT,
  status VARCHAR(20) NOT NULL DEFAULT 'PENDING' CHECK (status IN ('DRAFT','PENDING','PUBLISHED','REJECTED','CLOSED')),
  embedding VECTOR(768),
  content_hash CHAR(64) NOT NULL,
  published_at TIMESTAMPTZ, expires_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX ix_jobs_status_field ON job_postings(status, field, published_at DESC);
CREATE INDEX ix_jobs_company ON job_postings(company_id, status);
CREATE INDEX ix_jobs_embedding ON job_postings USING hnsw (embedding vector_cosine_ops);
CREATE TABLE job_skills (
  job_id UUID NOT NULL REFERENCES job_postings(id) ON DELETE CASCADE,
  skill_id INT NOT NULL REFERENCES skills(id),
  requirement VARCHAR(10) NOT NULL CHECK (requirement IN ('REQUIRED','PREFERRED')),
  min_proficiency SMALLINT,
  PRIMARY KEY (job_id, skill_id)
);
CREATE INDEX ix_job_skills_skill ON job_skills(skill_id);
CREATE TABLE bookmarks (
  student_id UUID NOT NULL REFERENCES student_profiles(user_id) ON DELETE CASCADE,
  job_id UUID NOT NULL REFERENCES job_postings(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (student_id, job_id)
);

-- ===== Recruitment pipeline
CREATE TABLE applications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id UUID NOT NULL REFERENCES student_profiles(user_id),
  job_id UUID NOT NULL REFERENCES job_postings(id),
  cv_version_id UUID NOT NULL REFERENCES cv_versions(id),
  cover_letter TEXT,
  status VARCHAR(20) NOT NULL DEFAULT 'SUBMITTED'
    CHECK (status IN ('SUBMITTED','UNDER_REVIEW','INTERVIEW','ACCEPTED','REJECTED','WITHDRAWN')),
  match_score SMALLINT,
  applied_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (student_id, job_id)
);
CREATE INDEX ix_applications_job_score ON applications(job_id, match_score DESC);
CREATE TABLE application_status_history (
  id BIGSERIAL PRIMARY KEY,
  application_id UUID NOT NULL REFERENCES applications(id) ON DELETE CASCADE,
  from_status VARCHAR(20), to_status VARCHAR(20) NOT NULL,
  changed_by UUID NOT NULL REFERENCES users(id),
  note VARCHAR(500),
  changed_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE interviews (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  application_id UUID NOT NULL REFERENCES applications(id) ON DELETE CASCADE,
  scheduled_at TIMESTAMPTZ NOT NULL,
  duration_min SMALLINT NOT NULL DEFAULT 30,
  mode VARCHAR(10) NOT NULL CHECK (mode IN ('ONLINE','ONSITE')),
  location_or_link VARCHAR(500),
  calendar_event_id VARCHAR(200),
  status VARCHAR(20) NOT NULL DEFAULT 'SCHEDULED' CHECK (status IN ('SCHEDULED','RESCHEDULED','CANCELLED','DONE')),
  reminder_sent_at TIMESTAMPTZ
);
CREATE TABLE company_reviews (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  student_id UUID NOT NULL REFERENCES student_profiles(user_id),
  application_id UUID NOT NULL UNIQUE REFERENCES applications(id),
  rating SMALLINT NOT NULL CHECK (rating BETWEEN 1 AND 5),
  comment TEXT,
  status VARCHAR(20) NOT NULL DEFAULT 'VISIBLE' CHECK (status IN ('VISIBLE','HIDDEN')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ===== AI results (owned by AI Service)
CREATE TABLE match_results (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  cv_version_id UUID NOT NULL REFERENCES cv_versions(id) ON DELETE CASCADE,
  job_id UUID NOT NULL REFERENCES job_postings(id) ON DELETE CASCADE,
  job_content_hash CHAR(64) NOT NULL,
  okf_score NUMERIC(6,2),
  display_score SMALLINT,
  status VARCHAR(20) NOT NULL CHECK (status IN ('SUCCESS','NO_RESULT','FAILED')),
  matched_skills JSONB,
  missing_skills JSONB,
  okf_factors JSONB,
  explanation TEXT,
  okf_version VARCHAR(80),
  computed_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (cv_version_id, job_id, job_content_hash)
);
CREATE TABLE skill_gap_roadmaps (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  match_result_id UUID NOT NULL REFERENCES match_results(id) ON DELETE CASCADE,
  items JSONB NOT NULL,
  progress JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE mock_interview_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id UUID NOT NULL REFERENCES student_profiles(user_id) ON DELETE CASCADE,
  job_id UUID NOT NULL REFERENCES job_postings(id),
  status VARCHAR(20) NOT NULL DEFAULT 'IN_PROGRESS' CHECK (status IN ('IN_PROGRESS','COMPLETED')),
  overall_score SMALLINT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE mock_interview_answers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id UUID NOT NULL REFERENCES mock_interview_sessions(id) ON DELETE CASCADE,
  question_no SMALLINT NOT NULL, question TEXT NOT NULL, answer TEXT,
  score SMALLINT, feedback TEXT
);
CREATE TABLE skill_trends (
  id BIGSERIAL PRIMARY KEY,
  skill_id INT NOT NULL REFERENCES skills(id),
  field VARCHAR(120) NOT NULL,
  window_start DATE NOT NULL, window_end DATE NOT NULL,
  current_count INT NOT NULL, previous_count INT NOT NULL, sample_size INT NOT NULL,
  demand_share NUMERIC(5,4) NOT NULL,
  growth_rate NUMERIC(7,4),
  is_trending BOOLEAN NOT NULL DEFAULT false,
  computed_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (skill_id, field, window_start)
);
CREATE INDEX ix_trends ON skill_trends(field, window_start, is_trending);

-- ===== System
CREATE TABLE notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  type VARCHAR(40) NOT NULL,
  title VARCHAR(200) NOT NULL,
  body TEXT NOT NULL,
  link VARCHAR(300),
  channel VARCHAR(10) NOT NULL DEFAULT 'IN_APP' CHECK (channel IN ('IN_APP','EMAIL')),
  delivery_status VARCHAR(10) NOT NULL DEFAULT 'SENT' CHECK (delivery_status IN ('PENDING','SENT','FAILED')),
  dedupe_key VARCHAR(200) UNIQUE,
  read_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX ix_notifications_user ON notifications(user_id, read_at, created_at DESC);
CREATE TABLE moderation_records (
  id BIGSERIAL PRIMARY KEY,
  admin_id UUID NOT NULL REFERENCES users(id),
  target_type VARCHAR(10) NOT NULL CHECK (target_type IN ('JOB','USER','COMPANY','REVIEW')),
  target_id UUID NOT NULL,
  action VARCHAR(20) NOT NULL CHECK (action IN ('APPROVE','REJECT','LOCK','UNLOCK','HIDE')),
  reason VARCHAR(500),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE ai_activity_logs (
  id BIGSERIAL PRIMARY KEY,
  request_type VARCHAR(30) NOT NULL,
  user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  ref_id UUID,
  status VARCHAR(10) NOT NULL CHECK (status IN ('SUCCESS','FAILED','SKIPPED')),
  cache_hit BOOLEAN NOT NULL DEFAULT false,
  llm_called BOOLEAN NOT NULL DEFAULT false,
  provider_model VARCHAR(80),
  tokens_in INT, tokens_out INT, cost_usd NUMERIC(10,6),
  latency_ms INT NOT NULL,
  error_code VARCHAR(60),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX ix_ai_logs ON ai_activity_logs(request_type, created_at);
CREATE TABLE ai_feedback (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  result_type VARCHAR(20) NOT NULL CHECK (result_type IN ('MATCH','ROADMAP','CV_SUGGESTION','SCREENING')),
  result_id UUID NOT NULL,
  message TEXT NOT NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'OPEN' CHECK (status IN ('OPEN','REVIEWED')),
  admin_note TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE outbox_events (
  id BIGSERIAL PRIMARY KEY,
  event_id UUID NOT NULL DEFAULT gen_random_uuid() UNIQUE,
  event_type VARCHAR(60) NOT NULL,
  payload JSONB NOT NULL,
  status VARCHAR(10) NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING','SENT')),
  attempts SMALLINT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  sent_at TIMESTAMPTZ
);
CREATE INDEX ix_outbox_pending ON outbox_events(status, created_at) WHERE status = 'PENDING';
