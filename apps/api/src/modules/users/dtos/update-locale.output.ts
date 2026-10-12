import { Field, ObjectType } from '@nestjs/graphql';
import { Me } from './me.dto';

@ObjectType()
export class UpdateLocaleOutput {
  @Field(() => Me) me: Me;
}
