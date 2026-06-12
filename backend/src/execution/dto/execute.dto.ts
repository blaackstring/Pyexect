import { IsString, IsNotEmpty, MaxLength } from 'class-validator';

export class ExecuteDto {
  @IsString()
  @IsNotEmpty({ message: 'Code cannot be empty' })
  @MaxLength(10000, { message: 'Code cannot exceed 10,000 characters' })
  code: string;
}
