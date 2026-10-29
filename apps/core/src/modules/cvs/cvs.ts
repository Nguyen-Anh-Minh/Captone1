import {
  BadRequestException, Body, Controller, ForbiddenException, Get, HttpCode, Injectable, Module, NotFoundException,
  HttpException, Param, ParseUUIDPipe, PayloadTooLargeException, Post, UnsupportedMediaTypeException,
  UploadedFile, UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { InjectRepository, TypeOrmModule } from '@nestjs/typeorm';
import { IsNotEmpty, IsString, MaxLength } from 'class-validator';
import { createHash, randomUUID } from 'crypto';
import { DataSource, IsNull, Repository } from 'typeorm';
import { AuthUser, CurrentUser, Roles } from '../../common/auth';
import { enqueueEvent } from '../../infrastructure/messaging/outbox';
import { Cv, CvVersion, RoleCode, StudentProfile } from '../../entities';
import { StorageService } from '../../infrastructure/storage/storage.service';

const MAX_BYTES = 5 * 1024 * 1024; // [TO BE CONFIRMED]
const ALLOWED: Record<string, (b: Buffer) => boolean> = {
  'application/pdf': (b) => b.subarray(0, 4).toString() === '%PDF',
  // DOCX is a ZIP container
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': (b) => b[0] === 0x50 && b[1] === 0x4b,
};

export class CreateCvDto { @IsString() @IsNotEmpty() @MaxLength(120) name: string; }

@Injectable()
export class CvsService {
  constructor(
    private readonly ds: DataSource,
    private readonly storage: StorageService,
    @InjectRepository(Cv) private readonly cvs: Repository<Cv>,
    @InjectRepository(CvVersion) private readonly versions: Repository<CvVersion>,
    @InjectRepository(StudentProfile) private readonly profiles: Repository<StudentProfile>,
  ) {}

  list(studentId: string) {
    return this.cvs.find({ where: { studentId, deletedAt: IsNull() }, relations: { versions: true }, order: { createdAt: 'DESC' } });
  }

  create(studentId: string, name: string) { return this.cvs.save(this.cvs.create({ studentId, name, isDefault: false })); }

  /** ST-20: the AI-processing notice must be accepted before the first analysis. */
  async giveConsent(studentId: string) { await this.profiles.update({ userId: studentId }, { aiConsentAt: new Date() }); }

  async owned(studentId: string, cvId: string) {
    const cv = await this.cvs.findOneBy({ id: cvId, deletedAt: IsNull() });
    if (!cv) throw new NotFoundException();
    if (cv.studentId !== studentId) throw new ForbiddenException();
    return cv;
  }

  /**
   * ST-05 / SYS-01: validate -> store file -> insert version + outbox event in ONE transaction
   * -> return 202 immediately. The AI Service parses in the background.
   */
  async upload(studentId: string, cvId: string, file?: Express.Multer.File) {
    if (!file) throw new BadRequestException('File is required');
    const profile = await this.profiles.findOneBy({ userId: studentId });
    if (!profile?.aiConsentAt) throw new HttpException('Accept the AI processing notice first', 428);
    await this.owned(studentId, cvId);
    if (file.size > MAX_BYTES) throw new PayloadTooLargeException('Max 5 MB');
    const check = ALLOWED[file.mimetype];
    if (!check || !check(file.buffer)) throw new UnsupportedMediaTypeException('Only PDF or DOCX');

    const storageKey = `cv/${studentId}/${randomUUID()}`; // never derived from the user's file name
    await this.storage.put(storageKey, file.buffer, file.mimetype);

    return this.ds.transaction(async (em) => {
      const { max } = await em.getRepository(CvVersion).createQueryBuilder('v')
        .select('COALESCE(MAX(v.version_no), 0)', 'max').where('v.cv_id = :cvId', { cvId }).getRawOne();
      const version = await em.getRepository(CvVersion).save(em.getRepository(CvVersion).create({
        cvId, versionNo: Number(max) + 1, storageKey, mimeType: file.mimetype, fileSize: file.size,
        checksum: createHash('sha256').update(file.buffer).digest('hex'), parseStatus: 'UPLOADED',
      }));
      await enqueueEvent(em, 'cv.uploaded', { cvVersionId: version.id, storageKey, mimeType: file.mimetype });
      return { versionId: version.id, versionNo: version.versionNo, parseStatus: version.parseStatus };
    });
  }

  async version(studentId: string, cvId: string, versionId: string) {
    await this.owned(studentId, cvId);
    const v = await this.versions.findOneBy({ id: versionId, cvId });
    if (!v) throw new NotFoundException();
    return { ...v, downloadUrl: await this.storage.signedUrl(v.storageKey) };
  }
}

@Roles(RoleCode.STUDENT)
@Controller('cvs')
export class CvsController {
  constructor(private readonly svc: CvsService) {}

  @Get() list(@CurrentUser() u: AuthUser) { return this.svc.list(u.id); }
  @Post() create(@CurrentUser() u: AuthUser, @Body() dto: CreateCvDto) { return this.svc.create(u.id, dto.name); }
  @Post('consent') @HttpCode(204) consent(@CurrentUser() u: AuthUser) { return this.svc.giveConsent(u.id); }

  @Post(':cvId/versions') @HttpCode(202)
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: MAX_BYTES + 1 } }))
  upload(@CurrentUser() u: AuthUser, @Param('cvId', ParseUUIDPipe) cvId: string, @UploadedFile() file?: Express.Multer.File) {
    return this.svc.upload(u.id, cvId, file);
  }

  @Get(':cvId/versions/:versionId')
  version(@CurrentUser() u: AuthUser, @Param('cvId', ParseUUIDPipe) cvId: string, @Param('versionId', ParseUUIDPipe) vid: string) {
    return this.svc.version(u.id, cvId, vid);
  }
}

@Module({
  imports: [TypeOrmModule.forFeature([Cv, CvVersion, StudentProfile])],
  controllers: [CvsController],
  providers: [CvsService],
})
export class CvsModule {}
