import { Module } from '@nestjs/common';
import { PassportModule } from '@nestjs/passport';
import { JwtModule } from '@nestjs/jwt';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { MemberAuthModule } from './member/member-auth.module';

/** Layer in the import order: this module imports only lower numbers (ENG-471). */
export const MODULE_LAYER = 20;

@Module({
  imports: [
    PassportModule.register({ defaultStrategy: 'jwt' }),
    JwtModule.registerAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        privateKey: config.get<string>('jwt.privateKey'),
        publicKey: config.get<string>('jwt.publicKey'),
        signOptions: {
          algorithm: 'RS256',
          expiresIn: config.get<number>('jwt.expiresIn'),
        },
      }),
    }),
    MemberAuthModule,
  ],
  exports: [JwtModule],
})
export class AuthModule {}
