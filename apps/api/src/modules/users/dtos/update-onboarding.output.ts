import { Field, ObjectType } from '@nestjs/graphql';
import { Me } from './me.dto';

@ObjectType()
export class UpdateOnboardingOutput {
  @Field(() => Me) me: Me;
}
