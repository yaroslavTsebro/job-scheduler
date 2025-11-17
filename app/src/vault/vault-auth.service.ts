import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as vault from 'node-vault';
import * as fs from 'fs';

interface AuthResult {
  ok: boolean;
  token: string | null;
  error: string | null;
  policies: string[];
  ttl: number;
}

interface AppRoleCredentials {
  role_id: string;
  secret_id: string;
}

interface VaultLoginResponse {
  auth: {
    client_token: string;
    policies: string[];
    lease_duration: number;
  };
}

@Injectable()
export class VaultAuthService {
  private readonly logger = new Logger(VaultAuthService.name);
  private client: vault.client;

  constructor(private configService: ConfigService) {
    const vaultAddr = this.configService.get<string>('VAULT_ADDR', 'http://vault:8200');
    this.client = vault({
      apiVersion: 'v1',
      endpoint: vaultAddr,
    });
  }

  async loginWithUserpass(username: string, password: string): Promise<AuthResult> {
    try {
      const response = (await this.client.userpassLogin({
        username,
        password,
      })) as VaultLoginResponse;

      this.logger.log(`User ${username} authenticated successfully`);

      return {
        ok: true,
        token: response.auth.client_token,
        error: null,
        policies: response.auth.policies,
        ttl: response.auth.lease_duration,
      };
    } catch (error) {
      const err = error as Error;
      this.logger.error(`Userpass login failed for ${username}: ${err.message}`);
      return {
        ok: false,
        token: null,
        error: `Authentication failed: ${err.message}`,
        policies: [],
        ttl: 0,
      };
    }
  }

  async loginWithAppRole(roleId: string, secretId: string): Promise<AuthResult> {
    try {
      const response = (await this.client.approleLogin({
        role_id: roleId,
        secret_id: secretId,
      })) as VaultLoginResponse;

      this.logger.log('AppRole authentication successful');

      return {
        ok: true,
        token: response.auth.client_token,
        error: null,
        policies: response.auth.policies,
        ttl: response.auth.lease_duration,
      };
    } catch (error) {
      const err = error as Error;
      this.logger.error(`AppRole login failed: ${err.message}`);
      return {
        ok: false,
        token: null,
        error: `Authentication failed: ${err.message}`,
        policies: [],
        ttl: 0,
      };
    }
  }

  async loginWithAppRoleFromFile(credentialsPath: string): Promise<AuthResult> {
    if (!fs.existsSync(credentialsPath)) {
      return {
        ok: false,
        token: null,
        error: `Credentials file not found: ${credentialsPath}`,
        policies: [],
        ttl: 0,
      };
    }

    try {
      const content = fs.readFileSync(credentialsPath, 'utf-8');
      const credentials: AppRoleCredentials = JSON.parse(content);

      return this.loginWithAppRole(credentials.role_id, credentials.secret_id);
    } catch (error) {
      const err = error as Error;
      return {
        ok: false,
        token: null,
        error: `Failed to read credentials: ${err.message}`,
        policies: [],
        ttl: 0,
      };
    }
  }

  async renewToken(token: string): Promise<AuthResult> {
    try {
      const tempClient = vault({
        apiVersion: 'v1',
        endpoint: this.configService.get<string>('VAULT_ADDR', 'http://vault:8200'),
        token,
      });

      const response = (await tempClient.tokenRenewSelf()) as VaultLoginResponse;

      this.logger.log('Token renewed successfully');

      return {
        ok: true,
        token: response.auth.client_token,
        error: null,
        policies: response.auth.policies,
        ttl: response.auth.lease_duration,
      };
    } catch (error) {
      const err = error as Error;
      this.logger.error(`Token renewal failed: ${err.message}`);
      return {
        ok: false,
        token: null,
        error: `Token renewal failed: ${err.message}`,
        policies: [],
        ttl: 0,
      };
    }
  }

  async lookupToken(
    token: string,
  ): Promise<{ ok: boolean; data: Record<string, unknown> | null; error: string | null }> {
    try {
      const tempClient = vault({
        apiVersion: 'v1',
        endpoint: this.configService.get<string>('VAULT_ADDR', 'http://vault:8200'),
        token,
      });

      const response = await tempClient.tokenLookupSelf();

      return {
        ok: true,
        data: response.data as Record<string, unknown>,
        error: null,
      };
    } catch (error) {
      const err = error as Error;
      return {
        ok: false,
        data: null,
        error: `Token lookup failed: ${err.message}`,
      };
    }
  }
}
