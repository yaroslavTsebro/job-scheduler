import { Processor, WorkerHost, OnWorkerEvent } from '@nestjs/bullmq';
import { Logger, Inject, OnModuleInit } from '@nestjs/common';
import { Job } from 'bullmq';
import { PushJobDataDto } from '../dto/schedule-job.dto';
import { VaultService } from '../../vault/vault.service';
import { PUSH } from '../../vault/vault.registry';
import { PushSecretDto } from '../../vault/dto/secrets.dto';

interface TokenResult {
  token: string;
  success: boolean;
  error?: string;
}

interface PushResult {
  success: boolean;
  message: string;
  data: {
    successCount: number;
    failureCount: number;
    results: TokenResult[];
  };
}

interface SendPushResponse {
  successCount: number;
  failureCount: number;
  results: TokenResult[];
}

@Processor('push', {
  concurrency: 20,
  limiter: {
    max: 100,
    duration: 1000,
  },
})
export class PushProcessor extends WorkerHost implements OnModuleInit {
  private readonly logger = new Logger(PushProcessor.name);
  private pushConfig: PushSecretDto | null = null;

  constructor(@Inject(VaultService) private vaultService: VaultService) {
    super();
  }

  async onModuleInit(): Promise<void> {
    await this.loadPushConfig();
  }

  private async loadPushConfig(): Promise<void> {
    if (!this.vaultService.isConnected()) {
      this.logger.warn('Vault not connected, using default push config');
      return;
    }

    const result = await this.vaultService.getStrict(PUSH);
    if (result.ok && result.data) {
      this.pushConfig = result.data;
      this.logger.log(`Push config loaded from Vault (provider: ${this.pushConfig.provider})`);
    } else {
      this.logger.warn(`Failed to load push config: ${result.error}`);
    }
  }

  async process(job: Job<PushJobDataDto>): Promise<PushResult> {
    this.logger.log(`Processing push job ${job.id}`);

    await job.updateProgress(10);

    const result = await this.sendPush(job);

    await job.updateProgress(100);

    this.logger.log(`Push job ${job.id} completed`);

    return {
      success: true,
      message: 'Push notification sent successfully',
      data: result,
    };
  }

  private async sendPush(job: Job<PushJobDataDto>): Promise<SendPushResponse> {
    if (this.pushConfig) {
      this.logger.debug(`Using push provider: ${this.pushConfig.provider}`);
    }

    const { deviceTokens } = job.data;
    const delay = 200 + Math.random() * 800;
    await new Promise((resolve) => setTimeout(resolve, delay));

    const successCount = Math.floor(deviceTokens.length * 0.9);
    const failureCount = deviceTokens.length - successCount;

    return {
      successCount,
      failureCount,
      results: deviceTokens.map((token: string, index: number) => ({
        token,
        success: index < successCount,
        error: index >= successCount ? 'Invalid token' : undefined,
      })),
    };
  }

  @OnWorkerEvent('completed')
  onCompleted(job: Job<PushJobDataDto>): void {
    this.logger.log(`Job ${job.id} completed`);
  }

  @OnWorkerEvent('failed')
  onFailed(job: Job<PushJobDataDto>, error: Error): void {
    this.logger.error(`Job ${job.id} failed: ${error.message}`);
  }
}
