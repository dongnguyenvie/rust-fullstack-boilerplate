import { Field, ObjectType } from '@nestjs/graphql';
import { AdminMe } from './admin-auth.dto';

@ObjectType()
export class AdminMeOutput {
  @Field(() => AdminMe)
  admin: AdminMe;
}
