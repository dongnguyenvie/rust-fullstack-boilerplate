import { Field, ObjectType } from '@nestjs/graphql';
import { BoostStatus } from './boost.dto';

@ObjectType()
export class MyBoostOutput {
  @Field(() => BoostStatus) boost: BoostStatus;
}
