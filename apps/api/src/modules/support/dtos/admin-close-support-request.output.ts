import { Field, ObjectType } from '@nestjs/graphql';
import { SupportRequestModel } from './support.dto';

@ObjectType()
export class AdminCloseSupportRequestOutput {
  @Field(() => SupportRequestModel)
  request: SupportRequestModel;
}
