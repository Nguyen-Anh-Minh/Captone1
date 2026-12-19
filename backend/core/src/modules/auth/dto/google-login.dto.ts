import { IsNotEmpty, IsString, MaxLength } from 'class-validator';

export class GoogleLoginDto {
  /** The ID token (JWT) that Google Identity Services returns after the user picks an account. */
  @IsString() @IsNotEmpty() @MaxLength(4096) credential: string;
}
