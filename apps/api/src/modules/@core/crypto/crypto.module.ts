import { Global, Module, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { setEncryptionKey } from './aes-gcm.util';

/**
 * CryptoModule — makes AES-GCM util functions available app-wide.
 * The util functions (encryptString/decryptString) are plain functions, so no
 * providers are exported — this module's own job is wiring `encryption.key`
 * from `ConfigService` into `aes-gcm.util` once at boot. Import this module
 * wherever you need to signal the crypto dep boundary.
 */
@Global()
@Module({})
export class CryptoModule implements OnModuleInit {
  constructor(private readonly configService: ConfigService) {}

  onModuleInit(): void {
    setEncryptionKey(this.configService.get<string>('encryption.key'));
  }
}
