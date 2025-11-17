import { Processor, WorkerHost, OnWorkerEvent } from '@nestjs/bullmq';
import { Logger, Inject, OnModuleInit } from '@nestjs/common';
import { Job } from 'bullmq';
import { SmsJobDataDto } from '../dto/schedule-job.dto';
import { VaultService } from '../../vault/vault.service';
import { SMS } from '../../vault/vault.registry';
import { SmsSecretDto } from '../../vault/dto/secrets.dto';

interface SmsResult {
  success: boolean;
  message: string;
  data: {
    sid: string;
    status: string;
    to: string;
    segments: number;
  };
}

interface SendSmsResponse {
  sid: string;
  status: string;
  to: string;
  segments: number;
}

@Processor('sms', {
  concurrency: 10,
  limiter: {
    max: 20,
    duration: 1000,
  },
})
export class SmsProcessor extends WorkerHost implements OnModuleInit {
  private readonly logger = new Logger(SmsProcessor.name);
  private smsConfig: SmsSecretDto | null = null;

  constructor(@Inject(VaultService) private vaultService: VaultService) {
    super();
  }

  async onModuleInit(): Promise<void> {
    await this.loadSmsConfig();
  }

  private async loadSmsConfig(): Promise<void> {
    if (!this.vaultService.isConnected()) {
      this.logger.warn('Vault not connected, using default SMS config');
      return;
    }

    const result = await this.vaultService.getStrict(SMS);
    if (result.ok && result.data) {
      this.smsConfig = result.data;
      this.logger.log(`SMS config loaded from Vault (provider: ${this.smsConfig.provider})`);
    } else {
      this.logger.warn(`Failed to load SMS config: ${result.error}`);
    }
  }

  async process(job: Job<SmsJobDataDto>): Promise<SmsResult> {
    this.logger.log(`Processing SMS job ${job.id}`);

    await job.updateProgress(10);

    const result = await this.sendSms(job);

    await job.updateProgress(100);

    this.logger.log(`SMS job ${job.id} completed`);

    return {
      success: true,
      message: 'SMS sent successfully',
      data: result,
    };
  }

  private async sendSms(job: Job<SmsJobDataDto>): Promise<SendSmsResponse> {
    if (this.smsConfig) {
      this.logger.debug(`Using SMS provider: ${this.smsConfig.provider}`);
    }

    const delay = 300 + Math.random() * 1000;
    await new Promise((resolve) => setTimeout(resolve, delay));

    if (Math.random() < 0.03) {
      throw new Error('SMS provider error');
    }

    return {
      sid: `SMS${Date.now()}`,
      status: 'sent',
      to: job.data.to,
      segments: Math.ceil(job.data.message.length / 160),
    };
  }

  @OnWorkerEvent('completed')
  onCompleted(job: Job<SmsJobDataDto>): void {
    this.logger.log(`Job ${job.id} completed`);
  }

  @OnWorkerEvent('failed')
  onFailed(job: Job<SmsJobDataDto>, error: Error): void {
    this.logger.error(`Job ${job.id} failed: ${error.message}`);
  }
}
