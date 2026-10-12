import { Field, ObjectType } from '@nestjs/graphql';
import { SupportRequestModel } from './support.dto';

@ObjectType()
export class SubmitSupportRequestOutput {
  @Field(() => SupportRequestModel)
  request: SupportRequestModel;
}
