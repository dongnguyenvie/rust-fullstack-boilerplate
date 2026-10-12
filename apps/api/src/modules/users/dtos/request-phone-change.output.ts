import { Field, ObjectType } from '@nestjs/graphql';
import { ContactChangeRequest } from './me.dto';

@ObjectType()
export class RequestPhoneChangeOutput {
  @Field(() => ContactChangeRequest) request: ContactChangeRequest;
}
