import { Global, Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Company } from '../companies/entities/company.entity';
import { StudentProfile } from '../profile/entities/student-profile.entity';
import { UsersModule } from '../users/users.module';
import { AuthToken } from './entities/auth-token.entity';
import { RefreshToken } from './entities/refresh-token.entity';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { AccountStateService } from './account-state.service';

@Global()
@Module({
  imports: [JwtModule.register({}), TypeOrmModule.forFeature([RefreshToken, AuthToken, StudentProfile, Company]), UsersModule],
  controllers: [AuthController],
  providers: [AuthService, AccountStateService],
  exports: [AuthService, AccountStateService, JwtModule],
})
export class AuthModule {}
