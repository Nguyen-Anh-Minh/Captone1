import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { AuditService } from '../audit/audit.service';
import { AuthService } from '../auth/auth.service';
import { ROLE_IDS, RoleCode } from '../users/entities/user.entity';
import { CompaniesService } from './companies.service';
import { InviteMemberDto } from './dto/company-member.dto';

/** HR accounts of one company, owner included. */
export const MAX_COMPANY_MEMBERS = 10;

export interface CompanyMemberView {
  userId: string; fullName: string; email: string; role: 'OWNER' | 'MEMBER'; status: string; joinedAt: Date; isMe: boolean;
}

/**
 * Several HR accounts per company (migration 0038). The OWNER (account that registered the company) invites colleagues
 * by e-mail — a new BUSINESS account, ACTIVE, with a set-password link like an Admin-created account — and removes them.
 * A removed member's account is LOCKED and its sessions revoked at once (a BUSINESS account without a company cannot
 * work). Members manage jobs, applicants and interviews; only the owner edits the company profile and its members.
 * Both actions are audited (actor role BUSINESS).
 */
@Injectable()
export class CompanyMembersService {
  constructor(
    private readonly ds: DataSource,
    private readonly companies: CompaniesService,
    private readonly auth: AuthService,
    private readonly audit: AuditService,
  ) {}

  async list(userId: string): Promise<{ myRole: 'OWNER' | 'MEMBER'; max: number; members: CompanyMemberView[] }> {
    const { company, role } = await this.companies.membership(userId);
    const rows: { userId: string; fullName: string; email: string; role: 'OWNER' | 'MEMBER'; status: string; joinedAt: Date }[] =
      await this.ds.query(
        `SELECT u.id AS userId, u.full_name AS fullName, u.email, m.role, u.status, m.created_at AS joinedAt
           FROM company_members m JOIN users u ON u.id = m.user_id
          WHERE m.company_id = ? AND u.deleted_at IS NULL ORDER BY m.role = 'OWNER' DESC, m.created_at`, [company.id]);
    return { myRole: role, max: MAX_COMPANY_MEMBERS, members: rows.map((r) => ({ ...r, isMe: r.userId === userId })) };
  }

  async invite(userId: string, dto: InviteMemberDto) {
    const { company, role } = await this.companies.membership(userId);
    if (role !== 'OWNER') throw new ForbiddenException('Chỉ chủ doanh nghiệp được mời thành viên.');
    const email = dto.email.trim().toLowerCase();
    const id = await this.ds.transaction(async (em) => {
      // Lock the company row: two invitations at once cannot pass the member limit together.
      await em.query('SELECT id FROM companies WHERE id = ? FOR UPDATE', [company.id]);
      const [{ n }] = await em.query('SELECT COUNT(*) AS n FROM company_members WHERE company_id = ?', [company.id]);
      if (Number(n) >= MAX_COMPANY_MEMBERS) throw new BadRequestException(`Mỗi doanh nghiệp tối đa ${MAX_COMPANY_MEMBERS} tài khoản HR.`);
      const [exists] = await em.query('SELECT id FROM users WHERE email = ? FOR UPDATE', [email]);
      if (exists) throw new ConflictException('Email đã được dùng cho một tài khoản khác (kể cả tài khoản đã xoá).');
      const [{ uuid }] = await em.query('SELECT UUID() AS uuid');
      await em.query(
        `INSERT INTO users (id, email, password_hash, role_id, full_name, status, email_verified_at)
         VALUES (?, ?, NULL, ?, ?, 'ACTIVE', NULL)`,
        [uuid, email, ROLE_IDS[RoleCode.BUSINESS], dto.fullName.trim()]);
      await em.query("INSERT INTO company_members (user_id, company_id, role, invited_by) VALUES (?, ?, 'MEMBER', ?)",
        [uuid, company.id, userId]);
      await this.audit.record({
        actorId: userId, actorRole: RoleCode.BUSINESS, action: 'COMPANY_MEMBER_ADD', targetType: 'USER', targetId: uuid,
        summary: { companyId: company.id, email },
      }, em);
      return uuid as string;
    });
    // Same set-password link as an Admin-created account (1 h, single use); no mail provider = link in the Core log.
    const inviteSent = await this.auth.sendPasswordReset(id);
    return { userId: id, inviteSent };
  }

  async remove(userId: string, memberId: string) {
    const { company, role } = await this.companies.membership(userId);
    if (role !== 'OWNER') throw new ForbiddenException('Chỉ chủ doanh nghiệp được gỡ thành viên.');
    if (memberId === userId) throw new BadRequestException('Không thể tự gỡ tài khoản chủ doanh nghiệp.');
    await this.ds.transaction(async (em) => {
      const [m] = await em.query('SELECT role FROM company_members WHERE user_id = ? AND company_id = ? FOR UPDATE', [memberId, company.id]);
      if (!m) throw new NotFoundException('Không tìm thấy thành viên trong doanh nghiệp này.');
      if (m.role === 'OWNER') throw new BadRequestException('Không thể gỡ chủ doanh nghiệp.');
      await em.query('DELETE FROM company_members WHERE user_id = ? AND company_id = ?', [memberId, company.id]);
      await em.query("UPDATE users SET status = 'LOCKED', row_version = row_version + 1 WHERE id = ? AND deleted_at IS NULL", [memberId]);
      await this.audit.record({
        actorId: userId, actorRole: RoleCode.BUSINESS, action: 'COMPANY_MEMBER_REMOVE', targetType: 'USER', targetId: memberId,
        summary: { companyId: company.id },
      }, em);
    });
    await this.auth.revokeAll(memberId);
    return { removed: memberId };
  }
}
