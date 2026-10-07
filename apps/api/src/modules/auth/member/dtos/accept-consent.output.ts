import { Field, ObjectType } from '@nestjs/graphql';

@ObjectType()
export class AcceptConsentOutput {
  @Field() ok: boolean;
}
