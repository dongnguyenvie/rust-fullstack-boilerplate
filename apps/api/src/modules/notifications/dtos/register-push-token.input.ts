import { Field, InputType } from '@nestjs/graphql';
import { IsEnum, IsString } from 'class-validator';
import { DevicePlatform } from '@repo/core';

/** NTF-7: after sign-in and once the OS permission is granted. */
@InputType()
export class RegisterPushTokenInput {
  @Field() @IsString() token: string;
  @Field() @IsString() deviceId: string;
  @Field(() => DevicePlatform) @IsEnum(DevicePlatform) platform: DevicePlatform;
}
