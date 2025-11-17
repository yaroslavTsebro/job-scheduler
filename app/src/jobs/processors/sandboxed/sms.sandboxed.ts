import { SandboxedJob } from 'bullmq';

interface SmsJobData {
  type: string;
  to: string;
  message: string;
  from?: string;
  priority?: number;
  campaignId?: string;
}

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

async function sendSms(jobData: SmsJobData): Promise<SendSmsResponse> {
  const delay = 300 + Math.random() * 1000;
  await new Promise((resolve) => setTimeout(resolve, delay));

  if (Math.random() < 0.03) {
    throw new Error('SMS provider error');
  }

  return {
    sid: `SMS${Date.now()}`,
    status: 'sent',
    to: jobData.to,
    segments: Math.ceil(jobData.message.length / 160),
  };
}

module.exports = async (job: SandboxedJob<SmsJobData>): Promise<SmsResult> => {
  await job.updateProgress(10);

  const result = await sendSms(job.data);

  await job.updateProgress(100);

  return {
    success: true,
    message: 'SMS sent successfully (sandboxed)',
    data: result,
  };
};
