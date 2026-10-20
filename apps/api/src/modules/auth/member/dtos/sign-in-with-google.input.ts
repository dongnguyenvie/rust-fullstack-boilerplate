import { Field, InputType } from '@nestjs/graphql';
import { Type } from 'class-transformer';
import { IsOptional, IsString, ValidateNested } from 'class-validator';
import { ConsentInput, DeviceInput } from '../../dtos/member-auth.dto';

@InputType()
export class SignInWithGoogleInput {
  @Field() @IsString() idToken: string;
  @Field(() => ConsentInput, { nullable: true })
  @IsOptional()
  @ValidateNested()
  @Type(() => ConsentInput)
  consent?: ConsentInput;
  @Field(() => DeviceInput) @ValidateNested() @Type(() => DeviceInput) device: DeviceInput;
}
