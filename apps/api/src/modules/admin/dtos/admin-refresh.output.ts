import { Field, ObjectType } from '@nestjs/graphql';
import { AdminAuthPayload } from './admin-auth.dto';

@ObjectType()
export class AdminRefreshOutput {
  @Field(() => AdminAuthPayload)
  session: AdminAuthPayload;
}
