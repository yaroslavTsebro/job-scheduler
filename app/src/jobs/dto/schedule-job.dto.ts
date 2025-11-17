import {
  IsString,
  IsEmail,
  IsOptional,
  IsNumber,
  IsArray,
  IsEnum,
  ValidateNested,
  Min,
  Max,
  IsObject,
} from 'class-validator';
import { Type } from 'class-transformer';

export enum JobType {
  EMAIL = 'email',
  SMS = 'sms',
  PUSH = 'push',
}

export class EmailJobDataDto {
  @IsEnum(JobType)
  type: JobType.EMAIL;

  @IsEmail({}, { each: true })
  to: string | string[];

  @IsString()
  subject: string;

  @IsString()
  body: string;

  @IsOptional()
  @IsEmail()
  from?: string;

  @IsOptional()
  @IsArray()
  @IsEmail({}, { each: true })
  cc?: string[];

  @IsOptional()
  @IsArray()
  @IsEmail({}, { each: true })
  bcc?: string[];

  @IsOptional()
  @IsNumber()
  @Min(1)
  @Max(10)
  priority?: number;
}

export class SmsJobDataDto {
  @IsEnum(JobType)
  type: JobType.SMS;

  @IsString()
  to: string;

  @IsString()
  message: string;

  @IsOptional()
  @IsString()
  from?: string;

  @IsOptional()
  @IsNumber()
  @Min(1)
  @Max(10)
  priority?: number;
}

export class PushJobDataDto {
  @IsEnum(JobType)
  type: JobType.PUSH;

  @IsArray()
  @IsString({ each: true })
  deviceTokens: string[];

  @IsString()
  title: string;

  @IsString()
  body: string;

  @IsOptional()
  @IsObject()
  data?: Record<string, unknown>;

  @IsOptional()
  @IsNumber()
  @Min(1)
  @Max(10)
  priority?: number;
}

export class ScheduleOptionsDto {
  @IsOptional()
  scheduledAt?: Date | string | number;

  @IsOptional()
  @IsNumber()
  delay?: number;

  @IsOptional()
  @IsNumber()
  @Min(1)
  @Max(10)
  priority?: number;

  @IsOptional()
  @IsNumber()
  @Min(1)
  @Max(10)
  attempts?: number;
}

export class ScheduleJobDto {
  @ValidateNested()
  @Type(() => Object)
  data: EmailJobDataDto | SmsJobDataDto | PushJobDataDto;

  @IsOptional()
  @ValidateNested()
  @Type(() => ScheduleOptionsDto)
  options?: ScheduleOptionsDto;
}

export class UpdateJobDto {
  @IsOptional()
  @IsString()
  subject?: string;

  @IsOptional()
  @IsString()
  body?: string;

  @IsOptional()
  @IsString()
  message?: string;

  @IsOptional()
  @IsString()
  title?: string;

  @IsOptional()
  to?: string | string[];
}

export class RecipientDto {
  @IsOptional()
  @IsEmail()
  email?: string;

  @IsOptional()
  @IsString()
  phone?: string;

  @IsOptional()
  @IsString()
  deviceToken?: string;
}

export class CampaignContentDto {
  @IsOptional()
  @IsString()
  subject?: string;

  @IsString()
  body: string;

  @IsOptional()
  @IsString()
  title?: string;
}

export class CreateCampaignFlowDto {
  @IsString()
  campaignId: string;

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => RecipientDto)
  recipients: RecipientDto[];

  @ValidateNested()
  @Type(() => CampaignContentDto)
  content: CampaignContentDto;
}
