import { Field, ObjectType } from '@nestjs/graphql';
import { PassportStatus } from './passport.dto';

@ObjectType()
export class ClearPassportOutput {
  @Field(() => PassportStatus) passport: PassportStatus;
}
