import { Module, Global } from '@nestjs/common';
import { VaultService } from './vault.service';
import { VaultAuthService } from './vault-auth.service';
import { VaultAuthController } from './vault-auth.controller';

@Global()
@Module({
  controllers: [VaultAuthController],
  providers: [VaultService, VaultAuthService],
  exports: [VaultService, VaultAuthService],
})
export class VaultModule {}
