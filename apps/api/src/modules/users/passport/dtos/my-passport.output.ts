import { Field, ObjectType } from '@nestjs/graphql';
import { PassportStatus } from './passport.dto';

@ObjectType()
export class MyPassportOutput {
  @Field(() => PassportStatus) passport: PassportStatus;
}
