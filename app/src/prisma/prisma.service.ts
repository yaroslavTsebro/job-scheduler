import { Injectable, OnModuleInit, OnModuleDestroy, Logger, Inject } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';
import { VaultService } from '../vault/vault.service';
import { DATABASE } from '../vault/vault.registry';
import { ConfigService } from '@nestjs/config';

@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(PrismaService.name);

  constructor(
    @Inject(VaultService) private vaultService: VaultService,
    private configService: ConfigService,
  ) {
    super({
      log: [
        { emit: 'event', level: 'query' },
        { emit: 'event', level: 'error' },
        { emit: 'event', level: 'warn' },
      ],
    });
  }

  async onModuleInit(): Promise<void> {
    await this.initializeDatabaseUrl();
    await this.$connect();
    this.logger.log('Prisma connected to database');

    this.$on('query' as never, (event: { query: string; duration: number }) => {
      this.logger.debug(`Query: ${event.query} (${event.duration}ms)`);
    });

    this.$on('error' as never, (event: { message: string }) => {
      this.logger.error(`Prisma error: ${event.message}`);
    });
  }

  private async initializeDatabaseUrl(): Promise<void> {
    const vaultEnabled = this.configService.get<boolean>('VAULT_ENABLED', false);

    if (!vaultEnabled || !this.vaultService.isConnected()) {
      this.logger.log('Using DATABASE_URL from environment');
      return;
    }

    const result = await this.vaultService.getStrict(DATABASE);

    if (!result.ok || !result.data) {
      this.logger.warn(`Failed to get database config from Vault: ${result.error}`);
      this.logger.log('Falling back to DATABASE_URL from environment');
      return;
    }

    const dbConfig = result.data;
    const databaseUrl = `postgresql://${dbConfig.username}:${dbConfig.password}@${dbConfig.host}:${dbConfig.port}/${dbConfig.database || 'pdp_db'}`;

    process.env.DATABASE_URL = databaseUrl;
    this.logger.log(`Database URL loaded from Vault (host: ${dbConfig.host})`);
  }

  async onModuleDestroy(): Promise<void> {
    await this.$disconnect();
    this.logger.log('Prisma disconnected from database');
  }

  async cleanDatabase(): Promise<void> {
    if (process.env.NODE_ENV === 'production') {
      throw new Error('Cannot clean database in production');
    }

    const models = Reflect.ownKeys(this).filter(
      (key) => typeof key === 'string' && !key.startsWith('_') && !key.startsWith('$'),
    );

    for (const model of models) {
      const modelDelegate = this[model as keyof this];
      if (modelDelegate && typeof modelDelegate === 'object' && 'deleteMany' in modelDelegate) {
        await (modelDelegate as { deleteMany: () => Promise<unknown> }).deleteMany();
      }
    }
  }
}
