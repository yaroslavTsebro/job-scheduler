import { IsString, IsNumber, Min, Max, IsNotEmpty } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';

export class DatabaseSecretDto {
  @IsString()
  @IsNotEmpty()
  host: string;

  @IsNumber()
  @Min(1)
  @Max(65535)
  port: number;

  @IsString()
  @IsNotEmpty()
  username: string;

  @IsString()
  @IsNotEmpty()
  password: string;

  @IsString()
  database?: string;
}

export class EmailSecretDto {
  @IsString()
  @IsNotEmpty()
  smtp_host: string;

  @IsNumber()
  @Min(1)
  @Max(65535)
  smtp_port: number;

  @IsString()
  @IsNotEmpty()
  smtp_user: string;

  @IsString()
  @IsNotEmpty()
  smtp_password: string;
}

export class SmsSecretDto {
  @IsString()
  @IsNotEmpty()
  provider: string;

  @IsString()
  @IsNotEmpty()
  api_key: string;

  @IsString()
  @IsNotEmpty()
  api_secret: string;
}

export class PushSecretDto {
  @IsString()
  @IsNotEmpty()
  provider: string;

  @IsString()
  @IsNotEmpty()
  api_key: string;
}

export class ApiKeySecretDto {
  @IsString()
  @IsNotEmpty()
  key: string;

  @IsString()
  expires_at?: string;
}

type SecretDtoClass =
  | typeof DatabaseSecretDto
  | typeof EmailSecretDto
  | typeof SmsSecretDto
  | typeof PushSecretDto
  | typeof ApiKeySecretDto;

export function validateSecret<T extends object>(
  data: Record<string, unknown>,
  dtoClass: new () => T,
): { valid: boolean; errors: string[]; data: T | null } {
  const instance = plainToInstance(dtoClass, data, {
    enableImplicitConversion: true,
  });

  const errors = validateSync(instance, {
    whitelist: true,
    forbidNonWhitelisted: false,
  });

  if (errors.length > 0) {
    const errorMessages = errors.map((error) => {
      const constraints = error.constraints || {};
      return Object.values(constraints).join(', ');
    });

    return {
      valid: false,
      errors: errorMessages,
      data: null,
    };
  }

  return {
    valid: true,
    errors: [],
    data: instance,
  };
}

export const SECRET_SCHEMAS: Record<string, SecretDtoClass> = {
  'pdp/database': DatabaseSecretDto,
  'pdp/email': EmailSecretDto,
  'pdp/sms': SmsSecretDto,
  'pdp/push': PushSecretDto,
};
