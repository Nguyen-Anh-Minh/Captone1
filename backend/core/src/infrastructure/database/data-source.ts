import { DataSource, DataSourceOptions } from 'typeorm';
import { ApplicationStatusHistory } from '../../modules/applications/entities/application-status-history.entity';
import { Application } from '../../modules/applications/entities/application.entity';
import { AssistantConversation } from '../../modules/assistant/entities/assistant-conversation.entity';
import { AssistantMessage } from '../../modules/assistant/entities/assistant-message.entity';
import { AuthToken } from '../../modules/auth/entities/auth-token.entity';
import { RefreshToken } from '../../modules/auth/entities/refresh-token.entity';
import { Company } from '../../modules/companies/entities/company.entity';
import {
  AssessmentQuestion, SkillAssessmentAnswer, SkillAssessmentAttempt, SkillCompetency, SkillRubric,
} from '../../modules/competency/entities/assessment.entity';
import { AiJob } from '../../modules/competency/entities/ai-job.entity';
import { LearningProgress, SkillLearningPlan } from '../../modules/competency/entities/learning.entity';
import { Interview } from '../../modules/interviews/entities/interview.entity';
import { CvAccessLog } from '../../modules/cvs/entities/cv-access-log.entity';
import { TalentInvitation } from '../../modules/talent/entities/talent-invitation.entity';
import { Cv, CvVersion } from '../../modules/cvs/entities/cv.entity';
import { Bookmark } from '../../modules/jobs/entities/bookmark.entity';
import { JobPosting, JobQualification, JobSkill } from '../../modules/jobs/entities/job-posting.entity';
import { MatchResult } from '../../modules/match/entities/match-result.entity';
import { ModerationRecord } from '../../modules/moderation/entities/moderation-record.entity';
import { AdminAuditLog } from '../../modules/audit/entities/admin-audit-log.entity';
import { Notification } from '../../modules/notifications/entities/notification.entity';
import { StudentProfile } from '../../modules/profile/entities/student-profile.entity';
import { StudentSkill } from '../../modules/profile/entities/student-skill.entity';
import { Skill } from '../../modules/skills/entities/skill.entity';
import { User } from '../../modules/users/entities/user.entity';
import { OutboxEvent } from '../messaging/outbox-event.entity';
import { InitialSchema1793232000000 } from '../../migrations/0001-initial-schema';
import { SeedReferenceData1793232000001 } from '../../migrations/0002-seed-reference-data';
import { AuthTokens1793232000002 } from '../../migrations/0003-auth-tokens';
import { SkillRoadmaps1793232000003 } from '../../migrations/0004-skill-roadmaps';
import { Be2Schema1793232000004 } from '../../migrations/0005-be2-schema';
import { DemoData1793232000005 } from '../../migrations/0006-demo-data';
import { CvSkillProvenance1794000000006 } from '../../migrations/0007-cv-skill-provenance';
import { CvProfileAutoSync1794000000007 } from '../../migrations/0008-cv-profile-auto-sync';
import { SkillDictionaryExpansion1794000000009 } from '../../migrations/0009-skill-dictionary-expansion';
import { SkillLevelProvenance1794000000010 } from '../../migrations/0010-skill-level-provenance';
import { SkillAssessments1794000000011 } from '../../migrations/0011-skill-assessments';
import { CsharpAssessmentSeed1794000000012 } from '../../migrations/0012-csharp-assessment-seed';
import { AiGeneratedRubrics1794000000013 } from '../../migrations/0013-ai-generated-rubrics';
import { LearningProgressAndPlans1794000000014 } from '../../migrations/0014-learning-progress-and-plans';
import { CvPipelineHardening1794000000015 } from '../../migrations/0015-cv-pipeline-hardening';
import { SkillOntology1794000000016 } from '../../migrations/0016-skill-ontology';
import { TalentSearch1794000000017 } from '../../migrations/0017-talent-search';
import { AiReadContract1794000000018 } from '../../migrations/0018-ai-read-contract';
import { AiReadContractV21794000000019 } from '../../migrations/0019-ai-read-contract-v2';
import { PublicProfile1794000000020 } from '../../migrations/0020-public-profile';
import { DemoLogosLocal1794000000021 } from '../../migrations/0021-demo-logos-local';
import { JobLevels1794000000022 } from '../../migrations/0022-job-levels';
import { DemoTechJobs1794000000023 } from '../../migrations/0023-demo-tech-jobs';
import { DemoCompanyLogos1794000000024 } from '../../migrations/0024-demo-company-logos';
import { LogoPlates1794000000025 } from '../../migrations/0025-logo-plates';
import { DemoJobs3001794000000026 } from '../../migrations/0026-demo-jobs-300';
import { DemoLogos3001794000000027 } from '../../migrations/0027-demo-logos-300';
import { MultiSector1794000000028 } from '../../migrations/0028-multi-sector';
import { DemoJobsSectors1794000000029 } from '../../migrations/0029-demo-jobs-sectors';
import { JobQualifications1794000000030 } from '../../migrations/0030-job-qualifications';
import { CareerTaxonomy1794000000031 } from '../../migrations/0031-career-taxonomy';
import { CareerKnowledgeBase1794000000032 } from '../../migrations/0032-career-knowledge-base';
import { AdminUsersAudit1794000000033 } from '../../migrations/0033-admin-users-audit';
import { AdminCompanyModeration1794000000034 } from '../../migrations/0034-admin-company-moderation';
import { CvConfirmedData1794000000035 } from '../../migrations/0035-cv-confirmed-data';
import { PublicProfileOptions1794000000036 } from '../../migrations/0036-public-profile-options';
import { StudentGapAnswers1794000000037 } from '../../migrations/0037-student-gap-answers';
import { CompanyMembers1794000000038 } from '../../migrations/0038-company-members';
import { PreferencesFeedbackDraftsModels1794000000039 } from '../../migrations/0039-preferences-feedback-drafts-models';
import { MarketData1794000000040 } from '../../migrations/0040-market-data';
import { DatasetSkillAliases1794000000041 } from '../../migrations/0041-dataset-skill-aliases';
import { JobExpiryProvenance1794000000042 } from '../../migrations/0042-job-expiry-provenance';
import { OpenJobsVerifiedCompany1794000000043 } from '../../migrations/0043-open-jobs-verified-company';
import { AuthEmailCodes1794000000044 } from '../../migrations/0044-auth-email-codes';
import { RealPostingsOnly1794000000045 } from '../../migrations/0045-real-postings-only';

/** Single source of DB options for the Nest app and the TypeORM CLI (ADR-05, ADR-10). */
/** Every entity lives in the module that owns its table (ARCHITECTURE §4.2). */
const ENTITIES = [
  User, RefreshToken, AuthToken, StudentProfile, Skill, StudentSkill, Cv, CvVersion, Company, JobPosting, JobSkill, JobQualification, Bookmark,
  Application, ApplicationStatusHistory, Notification, ModerationRecord, OutboxEvent, MatchResult,
  LearningProgress, SkillLearningPlan, SkillRubric, SkillCompetency, AssessmentQuestion, SkillAssessmentAttempt, SkillAssessmentAnswer,
  Interview, AssistantConversation, AssistantMessage, AiJob, CvAccessLog, TalentInvitation, AdminAuditLog,
];

export const dataSourceOptions: DataSourceOptions = {
  type: 'mysql',
  url: process.env.DATABASE_URL ?? 'mysql://sscip:sscip@localhost:3306/sscip',
  charset: 'utf8mb4_0900_ai_ci',
  timezone: 'Z',
  // MySQL 8.4 signs in with caching_sha2_password. Without TLS (private Docker network) the driver must be allowed to ask
  // the server for its public key. With a database outside this network, use TLS and set DATABASE_ALLOW_PUBLIC_KEY=false.
  extra: { allowPublicKeyRetrieval: process.env.DATABASE_ALLOW_PUBLIC_KEY !== 'false' },
  entities: ENTITIES,
  migrations: [InitialSchema1793232000000, SeedReferenceData1793232000001, AuthTokens1793232000002, SkillRoadmaps1793232000003,
    Be2Schema1793232000004, DemoData1793232000005, CvSkillProvenance1794000000006, CvProfileAutoSync1794000000007,
    SkillDictionaryExpansion1794000000009, SkillLevelProvenance1794000000010, SkillAssessments1794000000011,
    CsharpAssessmentSeed1794000000012, AiGeneratedRubrics1794000000013,
    LearningProgressAndPlans1794000000014, CvPipelineHardening1794000000015, SkillOntology1794000000016, TalentSearch1794000000017, AiReadContract1794000000018, AiReadContractV21794000000019, PublicProfile1794000000020, DemoLogosLocal1794000000021, JobLevels1794000000022, DemoTechJobs1794000000023, DemoCompanyLogos1794000000024, LogoPlates1794000000025, DemoJobs3001794000000026, DemoLogos3001794000000027, MultiSector1794000000028, DemoJobsSectors1794000000029, JobQualifications1794000000030, CareerTaxonomy1794000000031, CareerKnowledgeBase1794000000032, AdminUsersAudit1794000000033, AdminCompanyModeration1794000000034, CvConfirmedData1794000000035, PublicProfileOptions1794000000036, StudentGapAnswers1794000000037, CompanyMembers1794000000038, PreferencesFeedbackDraftsModels1794000000039, MarketData1794000000040, DatasetSkillAliases1794000000041, JobExpiryProvenance1794000000042, OpenJobsVerifiedCompany1794000000043, AuthEmailCodes1794000000044, RealPostingsOnly1794000000045],
  migrationsTableName: 'migrations',
  synchronize: false,
};

export default new DataSource(dataSourceOptions);
