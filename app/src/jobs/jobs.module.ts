import { Module } from '@nestjs/common';
import { BullModule } from '@nestjs/bullmq';
import { JobsController } from './jobs.controller';
import { JobsService } from './jobs.service';
import { EmailProcessor } from './processors/email.processor';
import { SmsProcessor } from './processors/sms.processor';
import { PushProcessor } from './processors/push.processor';
import { FlowProducerService } from './flow-producer.service';
import { SandboxedWorkerService } from './sandboxed-worker.service';

@Module({
  imports: [
    BullModule.registerQueue(
      {
        name: 'email',
        defaultJobOptions: {
          attempts: 3,
          backoff: { type: 'exponential', delay: 2000 },
          removeOnComplete: { count: 100 },
          removeOnFail: { count: 50 },
        },
      },
      {
        name: 'sms',
        defaultJobOptions: {
          attempts: 3,
          backoff: { type: 'exponential', delay: 2000 },
          removeOnComplete: { count: 100 },
          removeOnFail: { count: 50 },
        },
      },
      {
        name: 'push',
        defaultJobOptions: {
          attempts: 3,
          backoff: { type: 'exponential', delay: 2000 },
          removeOnComplete: { count: 100 },
          removeOnFail: { count: 50 },
        },
      },
    ),
    BullModule.registerFlowProducer({
      name: 'flow',
    }),
  ],
  controllers: [JobsController],
  providers: [
    JobsService,
    EmailProcessor,
    SmsProcessor,
    PushProcessor,
    FlowProducerService,
    SandboxedWorkerService,
  ],
})
export class JobsModule {}
