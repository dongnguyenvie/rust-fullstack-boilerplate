import { Field, ObjectType } from '@nestjs/graphql';
import { PassportStatus } from './passport.dto';

@ObjectType()
export class SetPassportLocationOutput {
  @Field(() => PassportStatus) passport: PassportStatus;
}
