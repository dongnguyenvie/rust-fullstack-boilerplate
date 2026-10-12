import { Field, ObjectType } from '@nestjs/graphql';
import { Me } from './me.dto';

@ObjectType()
export class ConfirmBirthdayOutput {
  @Field(() => Me) me: Me;
}
