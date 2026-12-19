import { Global, Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Company } from '../companies/entities/company.entity';
import { StudentProfile } from '../profile/entities/student-profile.entity';
import { NotificationsModule } from '../notifications/notifications.module';
import { UsersModule } from '../users/users.module';
import { EmailDomainChecker } from './email-domain.checker';
import { AuthToken } from './entities/auth-token.entity';
import { RefreshToken } from './entities/refresh-token.entity';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { AccountStateService } from './account-state.service';
import { GoogleTokenVerifier } from './google-token.verifier';

@Global()
@Module({
  imports: [JwtModule.register({}), TypeOrmModule.forFeature([RefreshToken, AuthToken, StudentProfile, Company]), UsersModule, NotificationsModule],
  controllers: [AuthController],
  providers: [AuthService, AccountStateService, EmailDomainChecker, GoogleTokenVerifier],
  exports: [AuthService, AccountStateService, JwtModule],
})
export class AuthModule {}
