import { Body, Controller, Delete, Get, Param, ParseIntPipe, Patch, Post, Put, Query, Res } from '@nestjs/common';
import type { Response } from 'express';
import { AuthUser, CurrentUser, Public, Roles } from '../../common/auth';
import { RoleCode } from '../users/entities/user.entity';
import {
  AliasDto, AuditQuery, FieldIndustryDto, ImportDto, IndustryDto, NodeDto, NodeSkillsDto, ProposalDecisionDto, RelationDto,
  RelationQuery, ReviewDto, SkillDto, SkillQuery, UpdateIndustryDto, UpdateNodeDto, UpdateRelationDto, UpdateSkillDto,
} from './dto/knowledge.dto';
import { KnowledgeService } from './knowledge.service';

/** Admin knowledge management (MASTER PROMPT ADDENDUM §14, docs/UNIVERSAL_CAREER_TAXONOMY.md). */
@Roles(RoleCode.ADMIN)
@Controller('admin/knowledge')
export class KnowledgeController {
  constructor(private readonly svc: KnowledgeService) {}

  @Get('overview') overview() { return this.svc.overview(); }

  @Post('industries') createIndustry(@CurrentUser() u: AuthUser, @Body() dto: IndustryDto) { return this.svc.createIndustry(u.id, dto); }
  @Patch('industries/:id')
  updateIndustry(@CurrentUser() u: AuthUser, @Param('id', ParseIntPipe) id: number, @Body() dto: UpdateIndustryDto) {
    return this.svc.updateIndustry(u.id, id, dto);
  }

  @Get('industries/:id/tree') tree(@Param('id', ParseIntPipe) id: number) { return this.svc.tree(id); }
  @Post('nodes') createNode(@CurrentUser() u: AuthUser, @Body() dto: NodeDto) { return this.svc.createNode(u.id, dto); }
  @Patch('nodes/:id') updateNode(@CurrentUser() u: AuthUser, @Param('id', ParseIntPipe) id: number, @Body() dto: UpdateNodeDto) {
    return this.svc.updateNode(u.id, id, dto);
  }
  @Delete('nodes/:id') deleteNode(@CurrentUser() u: AuthUser, @Param('id', ParseIntPipe) id: number) { return this.svc.deleteNode(u.id, id); }
  @Get('nodes/:id/skills') nodeSkills(@Param('id', ParseIntPipe) id: number) { return this.svc.nodeSkills(id); }
  @Put('nodes/:id/skills') setNodeSkills(@CurrentUser() u: AuthUser, @Param('id', ParseIntPipe) id: number, @Body() dto: NodeSkillsDto) {
    return this.svc.setNodeSkills(u.id, id, dto.skillIds);
  }

  @Get('skills') skills(@Query() q: SkillQuery) { return this.svc.skills(q); }
  @Post('skills') createSkill(@CurrentUser() u: AuthUser, @Body() dto: SkillDto) { return this.svc.createSkill(u.id, dto); }
  @Patch('skills/:id') updateSkill(@CurrentUser() u: AuthUser, @Param('id', ParseIntPipe) id: number, @Body() dto: UpdateSkillDto) {
    return this.svc.updateSkill(u.id, id, dto);
  }
  @Post('skills/:id/aliases') addAlias(@CurrentUser() u: AuthUser, @Param('id', ParseIntPipe) id: number, @Body() dto: AliasDto) {
    return this.svc.addAlias(u.id, id, dto);
  }
  @Delete('aliases/:id') deleteAlias(@CurrentUser() u: AuthUser, @Param('id', ParseIntPipe) id: number) { return this.svc.deleteAlias(u.id, id); }

  @Get('relations') relations(@Query() q: RelationQuery) { return this.svc.relations(q); }
  @Post('relations') createRelation(@CurrentUser() u: AuthUser, @Body() dto: RelationDto) { return this.svc.createRelation(u.id, dto); }
  @Patch('relations/:id') updateRelation(@CurrentUser() u: AuthUser, @Param('id', ParseIntPipe) id: number, @Body() dto: UpdateRelationDto) {
    return this.svc.updateRelation(u.id, id, dto);
  }
  @Delete('relations/:id') deleteRelation(@CurrentUser() u: AuthUser, @Param('id', ParseIntPipe) id: number) { return this.svc.deleteRelation(u.id, id); }

  @Post('review') review(@CurrentUser() u: AuthUser, @Body() dto: ReviewDto) { return this.svc.review(u.id, dto); }
  @Get('fields') fields() { return this.svc.fieldMap(); }
  @Put('fields') setField(@CurrentUser() u: AuthUser, @Body() dto: FieldIndustryDto) { return this.svc.setFieldIndustry(u.id, dto); }
  @Get('duplicates') duplicates() { return this.svc.duplicates(); }

  @Get('proposals') proposals(@Query('status') status?: string) {
    return this.svc.proposals(['PENDING', 'APPROVED', 'REJECTED'].includes(status ?? '') ? status : 'PENDING');
  }
  @Post('proposals/:id/decision')
  decide(@CurrentUser() u: AuthUser, @Param('id', ParseIntPipe) id: number, @Body() dto: ProposalDecisionDto) {
    return this.svc.decideProposal(u.id, id, dto);
  }

  @Get('export')
  async export(@Query('format') format: string, @Res({ passthrough: true }) res: Response) {
    const file = await this.svc.exportAll(format === 'csv' ? 'csv' : 'json');
    res.setHeader('Content-Type', file.contentType);
    res.setHeader('Content-Disposition', `attachment; filename="${file.filename}"`);
    return file.body;
  }
  @Post('import') import(@CurrentUser() u: AuthUser, @Body() dto: ImportDto) { return this.svc.import(u.id, dto); }
  @Get('audit') audit(@Query() q: AuditQuery) { return this.svc.auditLog(q); }
}

/** Industry list for every form (job field picker); no login needed, names only. */
@Controller('industries')
export class IndustriesController {
  constructor(private readonly svc: KnowledgeService) {}
  @Public() @Get() list() { return this.svc.publicIndustries(); }
}
