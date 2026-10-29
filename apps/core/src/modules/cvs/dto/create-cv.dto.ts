import { IsNotEmpty, IsString, MaxLength } from 'class-validator';

export class CreateCvDto {
  @IsString() @IsNotEmpty() @MaxLength(120) name: string;
}
