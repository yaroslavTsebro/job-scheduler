import { Injectable, OnModuleDestroy, OnModuleInit, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Worker } from 'bullmq';
import * as path from 'path';

interface WorkerConfig {
  queueName: string;
  processorPath: string;
  concurrency: number;
  limiter: {
    max: number;
    duration: number;
  };
}

@Injectable()
export class SandboxedWorkerService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(SandboxedWorkerService.name);
  private workers: Worker[] = [];
  private enabled: boolean;

  constructor(private configService: ConfigService) {
    this.enabled = this.configService.get<boolean>('SANDBOXED_WORKERS_ENABLED', false);
  }

  async onModuleInit(): Promise<void> {
    if (!this.enabled) {
      this.logger.log('Sandboxed workers are disabled');
      return;
    }

    const redisConnection = {
      host: this.configService.get<string>('REDIS_HOST', 'localhost'),
      port: this.configService.get<number>('REDIS_PORT', 6379),
      db: this.configService.get<number>('REDIS_DB', 0),
    };

    const workerConfigs: WorkerConfig[] = [
      {
        queueName: 'email-sandboxed',
        processorPath: path.join(__dirname, 'processors/sandboxed/email.sandboxed.js'),
        concurrency: 3,
        limiter: { max: 5, duration: 1000 },
      },
      {
        queueName: 'sms-sandboxed',
        processorPath: path.join(__dirname, 'processors/sandboxed/sms.sandboxed.js'),
        concurrency: 5,
        limiter: { max: 10, duration: 1000 },
      },
      {
        queueName: 'push-sandboxed',
        processorPath: path.join(__dirname, 'processors/sandboxed/push.sandboxed.js'),
        concurrency: 10,
        limiter: { max: 50, duration: 1000 },
      },
    ];

    for (const config of workerConfigs) {
      const worker = new Worker(config.queueName, config.processorPath, {
        connection: redisConnection,
        concurrency: config.concurrency,
        limiter: config.limiter,
        useWorkerThreads: true,
      });

      worker.on('completed', (job) => {
        this.logger.log(`Sandboxed job ${job.id} completed in ${config.queueName}`);
      });

      worker.on('failed', (job, error) => {
        this.logger.error(
          `Sandboxed job ${job?.id} failed in ${config.queueName}: ${error.message}`,
        );
      });

      worker.on('error', (error) => {
        this.logger.error(`Worker error in ${config.queueName}: ${error.message}`);
      });

      this.workers.push(worker);
      this.logger.log(`Started sandboxed worker for ${config.queueName}`);
    }
  }

  async onModuleDestroy(): Promise<void> {
    this.logger.log('Shutting down sandboxed workers');
    await Promise.all(this.workers.map((worker) => worker.close()));
    this.logger.log('All sandboxed workers closed');
  }

  getWorkerStats(): { queueName: string; isRunning: boolean; isPaused: boolean }[] {
    return this.workers.map((worker) => ({
      queueName: worker.name,
      isRunning: worker.isRunning(),
      isPaused: worker.isPaused(),
    }));
  }

  async pauseAllSandboxed(): Promise<void> {
    await Promise.all(this.workers.map((worker) => worker.pause()));
    this.logger.log('All sandboxed workers paused');
  }

  async resumeAllSandboxed(): Promise<void> {
    this.workers.forEach((worker) => worker.resume());
    this.logger.log('All sandboxed workers resumed');
  }
}
