import { IsNotEmpty, IsString, MaxLength } from 'class-validator';

export class RenameCvDto {
  @IsString() @IsNotEmpty() @MaxLength(120) name: string;
}
