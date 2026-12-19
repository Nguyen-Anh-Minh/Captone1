import { IsNotEmpty, IsOptional, IsString } from 'class-validator';

/**
 * The web sends nothing: the refresh token comes from the httpOnly cookie (audit item 4).
 * Clients without cookies (e2e scripts) may still send it in the body.
 */
export class RefreshDto {
  @IsOptional() @IsString() @IsNotEmpty() refreshToken?: string;
}
