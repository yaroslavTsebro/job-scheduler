import {
  Controller,
  Post,
  Get,
  Patch,
  Delete,
  Body,
  Param,
  HttpException,
  HttpStatus,
} from '@nestjs/common';
import { JobsService } from './jobs.service';
import { FlowProducerService } from './flow-producer.service';
import { SandboxedWorkerService } from './sandboxed-worker.service';
import {
  ScheduleJobDto,
  UpdateJobDto,
  CreateCampaignFlowDto,
} from './dto/schedule-job.dto';

@Controller('jobs')
export class JobsController {
  constructor(
    private readonly jobsService: JobsService,
    private readonly flowProducerService: FlowProducerService,
    private readonly sandboxedWorkerService: SandboxedWorkerService,
  ) {}

  @Post('schedule')
  async scheduleJob(@Body() dto: ScheduleJobDto) {
    const jobId = await this.jobsService.scheduleJob(dto.data, dto.options);
    return {
      success: true,
      data: { jobId, message: 'Job scheduled successfully' },
    };
  }

  @Get(':id/report')
  async getJobReport(@Param('id') id: string) {
    const report = await this.jobsService.getJobReport(id);
    if (!report) {
      throw new HttpException('Job not found', HttpStatus.NOT_FOUND);
    }
    return { success: true, data: report };
  }

  @Patch(':id')
  async updateJob(@Param('id') id: string, @Body() dto: UpdateJobDto) {
    const success = await this.jobsService.updateJob(id, dto);
    if (!success) {
      throw new HttpException(
        'Cannot update job. It may not exist or already processed.',
        HttpStatus.BAD_REQUEST,
      );
    }
    return {
      success: true,
      data: { jobId: id, message: 'Job updated successfully' },
    };
  }

  @Delete(':id')
  async deleteJob(@Param('id') id: string) {
    const success = await this.jobsService.removeJob(id);
    if (!success) {
      throw new HttpException('Job not found', HttpStatus.NOT_FOUND);
    }
    return {
      success: true,
      data: { jobId: id, message: 'Job deleted successfully' },
    };
  }

  @Post('pause')
  async pauseAll() {
    await this.jobsService.pauseAll();
    return { success: true, data: { message: 'All queues paused' } };
  }

  @Post('resume')
  async resumeAll() {
    await this.jobsService.resumeAll();
    return { success: true, data: { message: 'All queues resumed' } };
  }

  @Get('stats')
  async getStats() {
    const stats = await this.jobsService.getStats();
    return { success: true, data: stats };
  }

  @Get('health')
  async healthCheck() {
    const isHealthy = await this.jobsService.healthCheck();
    if (!isHealthy) {
      throw new HttpException('Service unhealthy', HttpStatus.SERVICE_UNAVAILABLE);
    }
    return {
      success: true,
      data: { status: 'healthy', timestamp: new Date().toISOString() },
    };
  }

  @Post('flows/campaign')
  async createCampaignFlow(@Body() dto: CreateCampaignFlowDto) {
    const result = await this.flowProducerService.createCampaignFlow(
      dto.campaignId,
      dto.recipients,
      dto.content,
    );
    return {
      success: true,
      data: {
        parentId: result.parentId,
        childrenIds: result.childrenIds,
        message: 'Campaign flow created successfully',
      },
    };
  }

  @Get('flows/:id/dependencies')
  async getFlowDependencies(@Param('id') id: string) {
    const flow = await this.flowProducerService.getFlowDependencies(id);
    if (!flow) {
      throw new HttpException('Flow not found', HttpStatus.NOT_FOUND);
    }
    return { success: true, data: flow };
  }

  @Get('sandboxed/stats')
  getSandboxedWorkerStats() {
    const stats = this.sandboxedWorkerService.getWorkerStats();
    return { success: true, data: stats };
  }

  @Post('sandboxed/pause')
  async pauseSandboxedWorkers() {
    await this.sandboxedWorkerService.pauseAllSandboxed();
    return { success: true, data: { message: 'All sandboxed workers paused' } };
  }

  @Post('sandboxed/resume')
  async resumeSandboxedWorkers() {
    await this.sandboxedWorkerService.resumeAllSandboxed();
    return { success: true, data: { message: 'All sandboxed workers resumed' } };
  }
}
