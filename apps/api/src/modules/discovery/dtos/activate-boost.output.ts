import { Field, ObjectType } from '@nestjs/graphql';
import { BoostStatus } from './boost.dto';

@ObjectType()
export class ActivateBoostOutput {
  @Field(() => BoostStatus) boost: BoostStatus;
}
