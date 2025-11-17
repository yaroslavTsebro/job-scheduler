import { SandboxedJob } from 'bullmq';

interface PushJobData {
  type: string;
  deviceTokens: string[];
  title: string;
  body: string;
  data?: Record<string, unknown>;
  priority?: number;
}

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

async function sendPush(jobData: PushJobData): Promise<SendPushResponse> {
  const { deviceTokens } = jobData;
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

module.exports = async (job: SandboxedJob<PushJobData>): Promise<PushResult> => {
  await job.updateProgress(10);

  const result = await sendPush(job.data);

  await job.updateProgress(100);

  return {
    success: true,
    message: 'Push notification sent successfully (sandboxed)',
    data: result,
  };
};
