import { IsEmail, IsNotEmpty, IsString, MaxLength } from 'class-validator';

export class InviteMemberDto {
  @IsEmail() @MaxLength(254) email: string;
  @IsString() @IsNotEmpty() @MaxLength(120) fullName: string;
}
