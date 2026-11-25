import { Body, Controller, Delete, Get, HttpCode, Param, ParseUUIDPipe, Patch, Post, UploadedFile, UseInterceptors } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { AuthUser, CurrentUser, Roles } from '../../common/auth';
import { RoleCode } from '../users/entities/user.entity';
import { CvsService } from './cvs.service';
import { MAX_CV_BYTES } from './domain/cv-file-policy';
import { ApplyCvSkillsDto } from './dto/apply-cv-skills.dto';
import { CreateCvDto } from './dto/create-cv.dto';
import { RenameCvDto } from './dto/rename-cv.dto';

@Roles(RoleCode.STUDENT)
@Controller('cvs')
export class CvsController {
  constructor(private readonly svc: CvsService) {}

  @Get() list(@CurrentUser() u: AuthUser) { return this.svc.list(u.id); }
  /** Employers that opened the student's CV through an application (S6). */
  @Get('access-log') accessLog(@CurrentUser() u: AuthUser) { return this.svc.accessLog(u.id); }
  @Post() create(@CurrentUser() u: AuthUser, @Body() dto: CreateCvDto) { return this.svc.create(u.id, dto.name); }
  @Post('consent') @HttpCode(204) consent(@CurrentUser() u: AuthUser) { return this.svc.giveConsent(u.id); }

  @Patch(':cvId') rename(@CurrentUser() u: AuthUser, @Param('cvId', ParseUUIDPipe) cvId: string, @Body() dto: RenameCvDto) {
    return this.svc.rename(u.id, cvId, dto.name);
  }

  @Delete(':cvId') @HttpCode(204)
  remove(@CurrentUser() u: AuthUser, @Param('cvId', ParseUUIDPipe) cvId: string) {
    return this.svc.remove(u.id, cvId);
  }

  @Post(':cvId/versions') @HttpCode(202)
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: MAX_CV_BYTES + 1 } }))
  upload(@CurrentUser() u: AuthUser, @Param('cvId', ParseUUIDPipe) cvId: string, @UploadedFile() file?: Express.Multer.File) {
    return this.svc.upload(u.id, cvId, file);
  }

  @Get(':cvId/versions/:versionId')
  version(@CurrentUser() u: AuthUser, @Param('cvId', ParseUUIDPipe) cvId: string, @Param('versionId', ParseUUIDPipe) vid: string) {
    return this.svc.version(u.id, cvId, vid);
  }

  @Get(':cvId/versions/:versionId/extracted-skills')
  extractedSkills(@CurrentUser() u: AuthUser, @Param('cvId', ParseUUIDPipe) cvId: string, @Param('versionId', ParseUUIDPipe) vid: string) {
    return this.svc.extractedSkills(u.id, cvId, vid);
  }

  @Post(':cvId/versions/:versionId/apply-skills')
  applyExtractedSkills(
    @CurrentUser() u: AuthUser,
    @Param('cvId', ParseUUIDPipe) cvId: string,
    @Param('versionId', ParseUUIDPipe) vid: string,
    @Body() dto: ApplyCvSkillsDto,
  ) {
    return this.svc.applyExtractedSkills(u.id, cvId, vid, dto.skills);
  }
}
