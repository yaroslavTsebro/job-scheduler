import { Controller, Post, Body, HttpException, HttpStatus } from '@nestjs/common';
import { IsString, IsNotEmpty } from 'class-validator';
import { VaultAuthService } from './vault-auth.service';

class UserpassLoginDto {
  @IsString()
  @IsNotEmpty()
  username: string;

  @IsString()
  @IsNotEmpty()
  password: string;
}

class AppRoleLoginDto {
  @IsString()
  @IsNotEmpty()
  role_id: string;

  @IsString()
  @IsNotEmpty()
  secret_id: string;
}

class TokenDto {
  @IsString()
  @IsNotEmpty()
  token: string;
}

@Controller('vault/auth')
export class VaultAuthController {
  constructor(private readonly vaultAuthService: VaultAuthService) {}

  @Post('userpass')
  async loginUserpass(@Body() dto: UserpassLoginDto) {
    const result = await this.vaultAuthService.loginWithUserpass(dto.username, dto.password);

    if (!result.ok) {
      throw new HttpException(result.error || 'Authentication failed', HttpStatus.UNAUTHORIZED);
    }

    return {
      success: true,
      data: {
        token: result.token,
        policies: result.policies,
        ttl: result.ttl,
      },
    };
  }

  @Post('approle')
  async loginAppRole(@Body() dto: AppRoleLoginDto) {
    const result = await this.vaultAuthService.loginWithAppRole(dto.role_id, dto.secret_id);

    if (!result.ok) {
      throw new HttpException(result.error || 'Authentication failed', HttpStatus.UNAUTHORIZED);
    }

    return {
      success: true,
      data: {
        token: result.token,
        policies: result.policies,
        ttl: result.ttl,
      },
    };
  }

  @Post('renew')
  async renewToken(@Body() dto: TokenDto) {
    const result = await this.vaultAuthService.renewToken(dto.token);

    if (!result.ok) {
      throw new HttpException(result.error || 'Token renewal failed', HttpStatus.UNAUTHORIZED);
    }

    return {
      success: true,
      data: {
        token: result.token,
        policies: result.policies,
        ttl: result.ttl,
      },
    };
  }

  @Post('lookup')
  async lookupToken(@Body() dto: TokenDto) {
    const result = await this.vaultAuthService.lookupToken(dto.token);

    if (!result.ok) {
      throw new HttpException(result.error || 'Token lookup failed', HttpStatus.UNAUTHORIZED);
    }

    return {
      success: true,
      data: result.data,
    };
  }
}
