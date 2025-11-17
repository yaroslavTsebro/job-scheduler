import { Injectable, OnModuleDestroy } from '@nestjs/common';
import { InjectFlowProducer } from '@nestjs/bullmq';
import { FlowProducer, FlowJob, JobNode } from 'bullmq';

interface FlowResult {
  job: JobNode;
  parentId: string;
  childrenIds: string[];
}

@Injectable()
export class FlowProducerService implements OnModuleDestroy {
  constructor(@InjectFlowProducer('flow') private flowProducer: FlowProducer) {}

  async createCampaignFlow(
    campaignId: string,
    recipients: { email?: string; phone?: string; deviceToken?: string }[],
    content: { subject?: string; body: string; title?: string },
  ): Promise<FlowResult> {
    const children: FlowJob[] = [];

    for (const recipient of recipients) {
      if (recipient.email) {
        children.push({
          name: 'email',
          queueName: 'email',
          data: {
            type: 'email',
            to: recipient.email,
            subject: content.subject || 'Campaign Message',
            body: content.body,
            campaignId,
          },
        });
      }

      if (recipient.phone) {
        children.push({
          name: 'sms',
          queueName: 'sms',
          data: {
            type: 'sms',
            to: recipient.phone,
            message: content.body,
            campaignId,
          },
        });
      }

      if (recipient.deviceToken) {
        children.push({
          name: 'push',
          queueName: 'push',
          data: {
            type: 'push',
            deviceTokens: [recipient.deviceToken],
            title: content.title || 'Campaign',
            body: content.body,
            data: { campaignId },
          },
        });
      }
    }

    const flowDefinition: FlowJob = {
      name: 'campaign-parent',
      queueName: 'email',
      data: {
        type: 'email',
        to: 'noreply@system.local',
        subject: `Campaign ${campaignId} completed`,
        body: `Campaign ${campaignId} has finished processing all messages.`,
        isCampaignSummary: true,
        campaignId,
        totalChildren: children.length,
      },
      children,
    };

    const flow = await this.flowProducer.add(flowDefinition);

    return {
      job: flow,
      parentId: flow.job.id as string,
      childrenIds: this.extractChildIds(flow),
    };
  }

  async getFlowDependencies(jobId: string): Promise<JobNode | null> {
    return this.flowProducer.getFlow({
      id: jobId,
      queueName: 'email',
    });
  }

  private extractChildIds(node: JobNode): string[] {
    const ids: string[] = [];

    if (node.children) {
      for (const child of node.children) {
        if (child.job.id) {
          ids.push(child.job.id as string);
        }
        ids.push(...this.extractChildIds(child));
      }
    }

    return ids;
  }

  async onModuleDestroy(): Promise<void> {
    await this.flowProducer.close();
  }
}
