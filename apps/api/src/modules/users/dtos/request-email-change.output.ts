import { Field, ObjectType } from '@nestjs/graphql';
import { ContactChangeRequest } from './me.dto';

@ObjectType()
export class RequestEmailChangeOutput {
  @Field(() => ContactChangeRequest) request: ContactChangeRequest;
}
