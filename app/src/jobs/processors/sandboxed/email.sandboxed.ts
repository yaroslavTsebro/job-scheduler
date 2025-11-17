import { SandboxedJob } from 'bullmq';

interface EmailJobData {
  type: string;
  to: string | string[];
  subject: string;
  body: string;
  from?: string;
  cc?: string[];
  bcc?: string[];
  priority?: number;
  isCampaignSummary?: boolean;
  campaignId?: string;
  totalChildren?: number;
}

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

async function sendEmail(jobData: EmailJobData): Promise<SendEmailResponse> {
  const delay = 500 + Math.random() * 1500;
  await new Promise((resolve) => setTimeout(resolve, delay));

  if (Math.random() < 0.05) {
    throw new Error('SMTP server timeout');
  }

  return {
    messageId: `msg-${Date.now()}`,
    accepted: Array.isArray(jobData.to) ? jobData.to : [jobData.to],
    rejected: [],
  };
}

module.exports = async (job: SandboxedJob<EmailJobData>): Promise<EmailResult> => {
  await job.updateProgress(10);

  const result = await sendEmail(job.data);

  await job.updateProgress(100);

  return {
    success: true,
    message: 'Email sent successfully (sandboxed)',
    data: result,
  };
};
