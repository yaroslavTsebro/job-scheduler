import { Injectable, OnModuleDestroy } from '@nestjs/common';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue, JobsOptions } from 'bullmq';
import {
  JobType,
  ScheduleOptionsDto,
  EmailJobDataDto,
  SmsJobDataDto,
  PushJobDataDto,
  UpdateJobDto,
} from './dto/schedule-job.dto';

type JobData = EmailJobDataDto | SmsJobDataDto | PushJobDataDto;

export interface QueueStats {
  waiting: number;
  active: number;
  completed: number;
  failed: number;
  delayed: number;
  paused: boolean;
}

export interface JobReport {
  id: string;
  type: string;
  data: unknown;
  state: string;
  progress: number | object | string | boolean;
  result: unknown;
  failedReason: string | undefined;
  createdAt: number;
  processedAt: number | undefined;
  finishedAt: number | undefined;
  attempts: number;
}

@Injectable()
export class JobsService implements OnModuleDestroy {
  constructor(
    @InjectQueue('email') private emailQueue: Queue,
    @InjectQueue('sms') private smsQueue: Queue,
    @InjectQueue('push') private pushQueue: Queue,
  ) {}

  async scheduleJob(
    data: JobData,
    options: ScheduleOptionsDto = {},
  ): Promise<string> {
    const queue = this.getQueue(data.type);

    const jobOptions: JobsOptions = {
      priority: options.priority || data.priority || 5,
      attempts: options.attempts || 3,
      backoff: { type: 'exponential', delay: 2000 },
    };

    if (options.scheduledAt) {
      const scheduledDate = new Date(options.scheduledAt);
      const delay = scheduledDate.getTime() - Date.now();
      if (delay > 0) {
        jobOptions.delay = delay;
      }
    } else if (options.delay) {
      jobOptions.delay = options.delay;
    }

    const job = await queue.add(data.type, data, jobOptions);
    return job.id as string;
  }

  async getJobReport(jobId: string): Promise<JobReport | null> {
    for (const queue of [this.emailQueue, this.smsQueue, this.pushQueue]) {
      const job = await queue.getJob(jobId);
      if (job) {
        const state = await job.getState();
        return {
          id: job.id as string,
          type: queue.name,
          data: job.data,
          state,
          progress: job.progress,
          result: job.returnvalue,
          failedReason: job.failedReason,
          createdAt: job.timestamp,
          processedAt: job.processedOn,
          finishedAt: job.finishedOn,
          attempts: job.attemptsMade,
        };
      }
    }
    return null;
  }

  async updateJob(jobId: string, newData: UpdateJobDto): Promise<boolean> {
    for (const queue of [this.emailQueue, this.smsQueue, this.pushQueue]) {
      const job = await queue.getJob(jobId);
      if (job) {
        const state = await job.getState();
        if (state === 'waiting' || state === 'delayed') {
          await job.updateData({ ...job.data, ...newData });
          return true;
        }
        return false;
      }
    }
    return false;
  }

  async removeJob(jobId: string): Promise<boolean> {
    for (const queue of [this.emailQueue, this.smsQueue, this.pushQueue]) {
      const job = await queue.getJob(jobId);
      if (job) {
        await job.remove();
        return true;
      }
    }
    return false;
  }

  async pauseAll(): Promise<void> {
    await Promise.all([
      this.emailQueue.pause(),
      this.smsQueue.pause(),
      this.pushQueue.pause(),
    ]);
  }

  async resumeAll(): Promise<void> {
    await Promise.all([
      this.emailQueue.resume(),
      this.smsQueue.resume(),
      this.pushQueue.resume(),
    ]);
  }

  async getStats(): Promise<Record<string, QueueStats>> {
    const stats: Record<string, QueueStats> = {};
    for (const queue of [this.emailQueue, this.smsQueue, this.pushQueue]) {
      const counts = await queue.getJobCounts();
      const isPaused = await queue.isPaused();
      stats[queue.name] = {
        waiting: counts.waiting || 0,
        active: counts.active || 0,
        completed: counts.completed || 0,
        failed: counts.failed || 0,
        delayed: counts.delayed || 0,
        paused: isPaused,
      };
    }
    return stats;
  }

  async healthCheck(): Promise<boolean> {
    try {
      const client = await this.emailQueue.client;
      await client.ping();
      return true;
    } catch {
      return false;
    }
  }

  async onModuleDestroy(): Promise<void> {
    await this.pauseAll();
    await Promise.all([
      this.emailQueue.close(),
      this.smsQueue.close(),
      this.pushQueue.close(),
    ]);
  }

  private getQueue(type: JobType): Queue {
    switch (type) {
      case JobType.EMAIL:
        return this.emailQueue;
      case JobType.SMS:
        return this.smsQueue;
      case JobType.PUSH:
        return this.pushQueue;
      default:
        throw new Error(`Unknown job type: ${type}`);
    }
  }
}
