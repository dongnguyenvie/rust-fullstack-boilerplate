import { Field, ObjectType } from '@nestjs/graphql';
import { AdminUserDetail } from './admin-users.dto';

@ObjectType()
export class AdminUserOutput {
  @Field(() => AdminUserDetail)
  user: AdminUserDetail;
}
