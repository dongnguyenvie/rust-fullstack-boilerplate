import { Field, InputType } from '@nestjs/graphql';
import { IsString } from 'class-validator';

@InputType()
export class LinkGoogleIdentityInput {
  @Field() @IsString() idToken: string;
}
