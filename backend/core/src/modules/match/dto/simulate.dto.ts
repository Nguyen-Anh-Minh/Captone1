import { ArrayMaxSize, ArrayMinSize, IsArray, IsInt, IsUUID, Min } from 'class-validator';

export class SimulateDto {
  @IsUUID() jobId: string;
  @IsArray() @ArrayMinSize(1) @ArrayMaxSize(10) @IsInt({ each: true }) @Min(1, { each: true }) skillIds: number[];
}
