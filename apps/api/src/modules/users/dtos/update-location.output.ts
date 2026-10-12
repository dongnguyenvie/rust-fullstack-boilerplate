import { Field, ObjectType } from '@nestjs/graphql';
import { Me } from './me.dto';

@ObjectType()
export class UpdateLocationOutput {
  @Field(() => Me) me: Me;
}
