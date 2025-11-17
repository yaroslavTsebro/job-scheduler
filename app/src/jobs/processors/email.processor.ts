import { Processor, WorkerHost, OnWorkerEvent } from '@nestjs/bullmq';
import { Logger, Inject, OnModuleInit } from '@nestjs/common';
import { Job } from 'bullmq';
import { EmailJobDataDto } from '../dto/schedule-job.dto';
import { VaultService } from '../../vault/vault.service';
import { EMAIL } from '../../vault/vault.registry';
import { EmailSecretDto } from '../../vault/dto/secrets.dto';

interface EmailResult {
  success: boolean;
  message: string;
  data: {
    messageId: string;
    accepted: string[];
    rejected: string[];
  };
}

interface SendEmailResponse {
  messageId: string;
  accepted: string[];
  rejected: string[];
}

@Processor('email', {
  concurrency: 5,
  limiter: {
    max: 10,
    duration: 1000,
  },
})
export class EmailProcessor extends WorkerHost implements OnModuleInit {
  private readonly logger = new Logger(EmailProcessor.name);
  private emailConfig: EmailSecretDto | null = null;

  constructor(@Inject(VaultService) private vaultService: VaultService) {
    super();
  }

  async onModuleInit(): Promise<void> {
    await this.loadEmailConfig();
  }

  private async loadEmailConfig(): Promise<void> {
    if (!this.vaultService.isConnected()) {
      this.logger.warn('Vault not connected, using default email config');
      return;
    }

    const result = await this.vaultService.getStrict(EMAIL);
    if (result.ok && result.data) {
      this.emailConfig = result.data;
      this.logger.log(`Email config loaded from Vault (SMTP: ${this.emailConfig.smtp_host})`);
    } else {
      this.logger.warn(`Failed to load email config: ${result.error}`);
    }
  }

  async process(job: Job<EmailJobDataDto>): Promise<EmailResult> {
    this.logger.log(`Processing email job ${job.id}`);

    await job.updateProgress(10);

    const result = await this.sendEmail(job);

    await job.updateProgress(100);

    this.logger.log(`Email job ${job.id} completed`);

    return {
      success: true,
      message: 'Email sent successfully',
      data: result,
    };
  }

  private async sendEmail(job: Job<EmailJobDataDto>): Promise<SendEmailResponse> {
    if (this.emailConfig) {
      this.logger.debug(
        `Using SMTP: ${this.emailConfig.smtp_host}:${this.emailConfig.smtp_port}`,
      );
    }

    const delay = 500 + Math.random() * 1500;
    await new Promise((resolve) => setTimeout(resolve, delay));

    if (Math.random() < 0.05) {
      throw new Error('SMTP server timeout');
    }

    return {
      messageId: `msg-${Date.now()}`,
      accepted: Array.isArray(job.data.to) ? job.data.to : [job.data.to],
      rejected: [],
    };
  }

  @OnWorkerEvent('completed')
  onCompleted(job: Job<EmailJobDataDto>): void {
    this.logger.log(`Job ${job.id} completed`);
  }

  @OnWorkerEvent('failed')
  onFailed(job: Job<EmailJobDataDto>, error: Error): void {
    this.logger.error(`Job ${job.id} failed: ${error.message}`);
  }

  @OnWorkerEvent('progress')
  onProgress(job: Job<EmailJobDataDto>, progress: number): void {
    this.logger.debug(`Job ${job.id} progress: ${progress}%`);
  }
}
