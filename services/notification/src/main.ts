import express, { Request, Response } from 'express';
import * as vault from 'node-vault';
import * as fs from 'fs';

interface VaultLoginResponse {
  auth: {
    client_token: string;
    policies: string[];
    lease_duration: number;
  };
}

interface VaultReadResponse {
  data: {
    data: Record<string, string | number>;
  };
}

interface ServiceConfig {
  queue_url: string;
  batch_size: number;
}

class NotificationService {
  private vaultClient: vault.client;
  private token: string = '';
  private tokenExpiry: number = 0;
  private config: ServiceConfig | null = null;

  constructor() {
    this.vaultClient = vault({
      apiVersion: 'v1',
      endpoint: process.env.VAULT_ADDR || 'http://vault:8200',
    });
  }

  async initialize(): Promise<void> {
    await this.authenticateWithVault();
    await this.loadConfig();
    this.startTokenRenewal();
  }

  private async authenticateWithVault(): Promise<void> {
    const credentialsPath =
      process.env.VAULT_APPROLE_PATH || '/vault/file/notification-service-approle.json';

    if (!fs.existsSync(credentialsPath)) {
      throw new Error(`AppRole credentials not found at ${credentialsPath}`);
    }

    const credentials = JSON.parse(fs.readFileSync(credentialsPath, 'utf-8'));

    console.log('Authenticating with Vault using AppRole...');

    const response = (await this.vaultClient.approleLogin({
      role_id: credentials.role_id,
      secret_id: credentials.secret_id,
    })) as VaultLoginResponse;

    this.token = response.auth.client_token;
    this.tokenExpiry = Date.now() + response.auth.lease_duration * 1000;
    this.vaultClient.token = this.token;

    console.log(`Authenticated successfully. Policies: ${response.auth.policies.join(', ')}`);
    console.log(`Token TTL: ${response.auth.lease_duration} seconds`);
  }

  private async loadConfig(): Promise<void> {
    console.log('Loading configuration from Vault...');

    const response = (await this.vaultClient.read(
      'secret/data/services/notification',
    )) as VaultReadResponse;
    const data = response.data.data;

    this.config = {
      queue_url: String(data.queue_url),
      batch_size: Number(data.batch_size),
    };

    console.log(`Config loaded: queue_url=${this.config.queue_url}, batch_size=${this.config.batch_size}`);
  }

  private startTokenRenewal(): void {
    const renewInterval = 30 * 60 * 1000;

    setInterval(async () => {
      try {
        if (Date.now() > this.tokenExpiry - 5 * 60 * 1000) {
          console.log('Renewing Vault token...');
          const response = (await this.vaultClient.tokenRenewSelf()) as VaultLoginResponse;
          this.tokenExpiry = Date.now() + response.auth.lease_duration * 1000;
          console.log('Token renewed successfully');
        }
      } catch (error) {
        console.error('Token renewal failed:', error);
        await this.authenticateWithVault();
      }
    }, renewInterval);
  }

  getConfig(): ServiceConfig | null {
    return this.config;
  }

  getTokenInfo(): { token: string; expiresIn: number } {
    return {
      token: this.token.substring(0, 10) + '...',
      expiresIn: Math.floor((this.tokenExpiry - Date.now()) / 1000),
    };
  }
}

async function main(): Promise<void> {
  const app = express();
  const port = process.env.PORT || 3001;

  const service = new NotificationService();

  try {
    await service.initialize();
  } catch (error) {
    console.error('Failed to initialize service:', error);
    process.exit(1);
  }

  app.get('/health', (_req: Request, res: Response) => {
    res.json({
      status: 'healthy',
      service: 'notification-service',
      timestamp: new Date().toISOString(),
    });
  });

  app.get('/config', (_req: Request, res: Response) => {
    const config = service.getConfig();
    if (!config) {
      res.status(500).json({ error: 'Config not loaded' });
      return;
    }
    res.json({ config });
  });

  app.get('/vault/token', (_req: Request, res: Response) => {
    res.json(service.getTokenInfo());
  });

  app.post('/notify', express.json(), (req: Request, res: Response) => {
    const { message, recipients } = req.body;
    console.log(`Sending notification to ${recipients?.length || 0} recipients: ${message}`);
    res.json({
      success: true,
      sent: recipients?.length || 0,
      config: service.getConfig(),
    });
  });

  app.listen(port, () => {
    console.log(`Notification service running on port ${port}`);
  });
}

main().catch(console.error);
