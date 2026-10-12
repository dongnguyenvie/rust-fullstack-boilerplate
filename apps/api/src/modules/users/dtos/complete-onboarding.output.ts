import { Field, ObjectType } from '@nestjs/graphql';
import { Me } from './me.dto';

@ObjectType()
export class CompleteOnboardingOutput {
  @Field(() => Me) me: Me;
}
