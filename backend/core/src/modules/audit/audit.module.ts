import { Global, Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AdminAuditLog } from './entities/admin-audit-log.entity';
import { AuditService } from './audit.service';

/** Global: any module that performs an Admin action records it here (no module imports another's repository). */
@Global()
@Module({
  imports: [TypeOrmModule.forFeature([AdminAuditLog])],
  providers: [AuditService],
  exports: [AuditService],
})
export class AuditModule {}
