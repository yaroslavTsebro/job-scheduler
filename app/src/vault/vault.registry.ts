import { Type } from '@nestjs/common';
import {
  DatabaseSecretDto,
  EmailSecretDto,
  SmsSecretDto,
  PushSecretDto,
} from './dto/secrets.dto';

export interface SecretDefinition<T extends object = object> {
  path: string;
  name: string;
  dtoClass: Type<T>;
  description?: string;
  required?: boolean;
}

export const DATABASE = Symbol('DATABASE');
export const EMAIL = Symbol('EMAIL');
export const SMS = Symbol('SMS');
export const PUSH = Symbol('PUSH');

export type SecretRegistry = {
  [DATABASE]: SecretDefinition<DatabaseSecretDto>;
  [EMAIL]: SecretDefinition<EmailSecretDto>;
  [SMS]: SecretDefinition<SmsSecretDto>;
  [PUSH]: SecretDefinition<PushSecretDto>;
};

export type SecretKey = keyof SecretRegistry;

export type SecretType<K extends SecretKey> = SecretRegistry[K] extends SecretDefinition<infer T>
  ? T
  : never;

export const SECRETS: SecretRegistry = {
  [DATABASE]: {
    path: 'pdp/database',
    name: 'Database',
    dtoClass: DatabaseSecretDto,
    description: 'Database connection credentials',
    required: true,
  },
  [EMAIL]: {
    path: 'pdp/email',
    name: 'Email',
    dtoClass: EmailSecretDto,
    description: 'SMTP server credentials',
    required: true,
  },
  [SMS]: {
    path: 'pdp/sms',
    name: 'SMS',
    dtoClass: SmsSecretDto,
    description: 'SMS provider API credentials',
    required: true,
  },
  [PUSH]: {
    path: 'pdp/push',
    name: 'Push',
    dtoClass: PushSecretDto,
    description: 'Push notification provider credentials',
    required: true,
  },
};

export function registerSecret<T extends object>(
  key: symbol,
  definition: SecretDefinition<T>,
): void {
  (SECRETS as Record<symbol, SecretDefinition>)[key] = definition;
}

export function getSecretDefinition<K extends SecretKey>(key: K): SecretRegistry[K] {
  return SECRETS[key];
}

export function getAllSecretDefinitions(): Array<{ key: symbol; definition: SecretDefinition }> {
  return Object.getOwnPropertySymbols(SECRETS).map((key) => ({
    key,
    definition: (SECRETS as Record<symbol, SecretDefinition>)[key],
  }));
}
