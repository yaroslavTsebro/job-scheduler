import { Injectable, OnModuleInit, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as vault from 'node-vault';
import * as fs from 'fs';
import { validateSecret } from './dto/secrets.dto';
import {
  SecretKey,
  SecretType,
  SECRETS,
  getAllSecretDefinitions,
} from './vault.registry';

interface VaultSecret {
  [key: string]: string | number | boolean;
}

interface VaultReadResponse {
  data: {
    data: VaultSecret;
    metadata: {
      created_time: string;
      deletion_time: string;
      destroyed: boolean;
      version: number;
    };
  };
}

export interface ValidatedSecret<T> {
  data: T;
  valid: boolean;
  errors: string[];
}

export interface SecretResult<T> {
  ok: boolean;
  data: T | null;
  error: string | null;
}

interface SecretValidationResult {
  name: string;
  path: string;
  valid: boolean;
  errors: string[];
  required: boolean;
}

@Injectable()
export class VaultService implements OnModuleInit {
  private readonly logger = new Logger(VaultService.name);
  private client: vault.client;
  private isInitialized = false;
  private secretsCache: Map<string, VaultSecret> = new Map();

  constructor(private configService: ConfigService) {}

  async onModuleInit(): Promise<void> {
    const vaultEnabled = this.configService.get<boolean>('VAULT_ENABLED', false);

    if (!vaultEnabled) {
      this.logger.log('Vault integration is disabled');
      return;
    }

    await this.initializeClient();
  }

  private async initializeClient(): Promise<void> {
    const vaultAddr = this.configService.get<string>('VAULT_ADDR', 'http://vault:8200');
    const tokenPath = this.configService.get<string>(
      'VAULT_TOKEN_PATH',
      '/vault/file/app-token.txt',
    );

    let token = this.configService.get<string>('VAULT_TOKEN', '');

    if (!token && fs.existsSync(tokenPath)) {
      token = fs.readFileSync(tokenPath, 'utf-8').trim();
      this.logger.log('Loaded Vault token from file');
    }

    if (!token) {
      this.logger.warn('No Vault token available, Vault integration disabled');
      return;
    }

    this.client = vault({
      apiVersion: 'v1',
      endpoint: vaultAddr,
      token,
    });

    try {
      const health = await this.client.health();
      this.logger.log(
        `Vault connected: ${health.initialized ? 'initialized' : 'not initialized'}, sealed: ${health.sealed}`,
      );
      this.isInitialized = true;
    } catch (error) {
      const err = error as Error;
      this.logger.error(`Failed to connect to Vault: ${err.message}`);
    }
  }

  async get<K extends SecretKey>(key: K): Promise<ValidatedSecret<SecretType<K>> | null> {
    const definition = SECRETS[key];
    if (!definition) {
      this.logger.error(`Secret definition not found for key`);
      return null;
    }

    const rawSecret = await this.getSecretByPath(definition.path);
    if (!rawSecret) {
      return null;
    }

    const validation = validateSecret(
      rawSecret,
      definition.dtoClass as new () => SecretType<K>,
    );

    if (!validation.valid) {
      this.logger.error(
        `Secret validation failed for ${definition.name}: ${validation.errors.join('; ')}`,
      );
    }

    return {
      data: validation.data as SecretType<K>,
      valid: validation.valid,
      errors: validation.errors,
    };
  }

  async getStrict<K extends SecretKey>(key: K): Promise<SecretResult<SecretType<K>>> {
    const result = await this.get(key);
    const definition = SECRETS[key];

    if (!result) {
      return {
        ok: false,
        data: null,
        error: `Secret ${definition.name} not found at ${definition.path}`,
      };
    }

    if (!result.valid) {
      return {
        ok: false,
        data: null,
        error: `Secret ${definition.name} validation failed: ${result.errors.join('; ')}`,
      };
    }

    return {
      ok: true,
      data: result.data,
      error: null,
    };
  }

  private async getSecretByPath(path: string): Promise<VaultSecret | null> {
    if (!this.isInitialized) {
      this.logger.warn('Vault not initialized, returning null');
      return null;
    }

    if (this.secretsCache.has(path)) {
      return this.secretsCache.get(path) as VaultSecret;
    }

    try {
      const response = (await this.client.read(`secret/data/${path}`)) as VaultReadResponse;
      const secretData = response.data.data;
      this.secretsCache.set(path, secretData);
      this.logger.debug(`Retrieved secret from ${path}`);
      return secretData;
    } catch (error) {
      const err = error as Error;
      this.logger.error(`Failed to read secret from ${path}: ${err.message}`);
      return null;
    }
  }

  async getSecretValue(path: string, key: string): Promise<string | null> {
    const secret = await this.getSecretByPath(path);
    if (!secret || !(key in secret)) {
      return null;
    }
    return String(secret[key]);
  }

  async refresh<K extends SecretKey>(key: K): Promise<ValidatedSecret<SecretType<K>> | null> {
    const definition = SECRETS[key];
    this.secretsCache.delete(definition.path);
    return this.get(key);
  }

  clearCache(): void {
    this.secretsCache.clear();
    this.logger.log('Secrets cache cleared');
  }

  async write<K extends SecretKey>(key: K, data: SecretType<K>): Promise<boolean> {
    if (!this.isInitialized) {
      this.logger.warn('Vault not initialized');
      return false;
    }

    const definition = SECRETS[key];
    const validation = validateSecret(
      data as VaultSecret,
      definition.dtoClass as new () => SecretType<K>,
    );

    if (!validation.valid) {
      this.logger.error(
        `Cannot write invalid secret ${definition.name}: ${validation.errors.join('; ')}`,
      );
      return false;
    }

    try {
      await this.client.write(`secret/data/${definition.path}`, { data });
      this.secretsCache.set(definition.path, data as VaultSecret);
      this.logger.log(`Secret ${definition.name} written to ${definition.path}`);
      return true;
    } catch (error) {
      const err = error as Error;
      this.logger.error(`Failed to write secret to ${definition.path}: ${err.message}`);
      return false;
    }
  }

  async validateAll(): Promise<{
    allValid: boolean;
    requiredValid: boolean;
    results: SecretValidationResult[];
  }> {
    const results: SecretValidationResult[] = [];
    const definitions = getAllSecretDefinitions();

    for (const { definition } of definitions) {
      const secret = await this.getSecretByPath(definition.path);

      if (!secret) {
        results.push({
          name: definition.name,
          path: definition.path,
          valid: false,
          errors: ['Secret not found'],
          required: definition.required ?? false,
        });
        continue;
      }

      const validation = validateSecret(secret, definition.dtoClass);
      results.push({
        name: definition.name,
        path: definition.path,
        valid: validation.valid,
        errors: validation.errors,
        required: definition.required ?? false,
      });
    }

    const allValid = results.every((r) => r.valid);
    const requiredValid = results.filter((r) => r.required).every((r) => r.valid);

    return { allValid, requiredValid, results };
  }

  getRegisteredSecrets(): Array<{
    name: string;
    path: string;
    description: string;
    required: boolean;
  }> {
    return getAllSecretDefinitions().map(({ definition }) => ({
      name: definition.name,
      path: definition.path,
      description: definition.description ?? '',
      required: definition.required ?? false,
    }));
  }

  isConnected(): boolean {
    return this.isInitialized;
  }
}
