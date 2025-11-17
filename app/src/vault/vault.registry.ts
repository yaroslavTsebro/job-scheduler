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
  },
  [EMAIL]: {
    path: 'pdp/email',
    name: 'Email',
    dtoClass: EmailSecretDto,
  },
  [SMS]: {
    path: 'pdp/sms',
    name: 'SMS',
    dtoClass: SmsSecretDto,
  },
  [PUSH]: {
    path: 'pdp/push',
    name: 'Push',
    dtoClass: PushSecretDto,
  },
};
