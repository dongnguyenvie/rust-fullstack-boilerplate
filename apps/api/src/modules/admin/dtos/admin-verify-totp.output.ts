import { Field, ObjectType } from '@nestjs/graphql';
import { AdminAuthPayload } from './admin-auth.dto';

@ObjectType()
export class AdminVerifyTotpOutput {
  @Field(() => AdminAuthPayload)
  session: AdminAuthPayload;
}
