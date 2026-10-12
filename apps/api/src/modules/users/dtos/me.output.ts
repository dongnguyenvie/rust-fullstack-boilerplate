import { Field, ObjectType } from '@nestjs/graphql';
import { Me } from './me.dto';

@ObjectType()
export class MeOutput {
  @Field(() => Me) me: Me;
}
