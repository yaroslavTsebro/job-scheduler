import { Controller, Get, Post, HttpException, HttpStatus } from '@nestjs/common';
import { VaultService } from './vault.service';
import { DATABASE, EMAIL, SMS, PUSH } from './vault.registry';

@Controller('vault')
export class VaultController {
  constructor(private readonly vaultService: VaultService) {}

  @Get('status')
  getStatus() {
    return {
      success: true,
      data: {
        connected: this.vaultService.isConnected(),
        registeredSecrets: this.vaultService.getRegisteredSecrets(),
      },
    };
  }

  @Get('secrets/database')
  async getDatabaseSecret() {
    return this.getSecretByKey(DATABASE);
  }

  @Get('secrets/email')
  async getEmailSecret() {
    return this.getSecretByKey(EMAIL);
  }

  @Get('secrets/sms')
  async getSmsSecret() {
    return this.getSecretByKey(SMS);
  }

  @Get('secrets/push')
  async getPushSecret() {
    return this.getSecretByKey(PUSH);
  }

  private async getSecretByKey(key: symbol) {
    if (!this.vaultService.isConnected()) {
      throw new HttpException('Vault not connected', HttpStatus.SERVICE_UNAVAILABLE);
    }

    const result = await this.vaultService.get(key);

    if (!result) {
      throw new HttpException('Secret not found', HttpStatus.NOT_FOUND);
    }

    if (!result.valid) {
      return {
        success: false,
        data: {
          valid: false,
          errors: result.errors,
        },
      };
    }

    return {
      success: true,
      data: {
        valid: true,
        secret: result.data,
      },
    };
  }

  @Post('cache/clear')
  clearCache() {
    this.vaultService.clearCache();
    return { success: true, data: { message: 'Cache cleared' } };
  }

  @Get('validate')
  async validateAllSecrets() {
    if (!this.vaultService.isConnected()) {
      throw new HttpException('Vault not connected', HttpStatus.SERVICE_UNAVAILABLE);
    }

    const validation = await this.vaultService.validateAll();

    return {
      success: true,
      data: validation,
    };
  }
}
