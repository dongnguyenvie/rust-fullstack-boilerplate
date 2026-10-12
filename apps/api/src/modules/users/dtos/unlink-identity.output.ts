import { Field, ObjectType } from '@nestjs/graphql';

@ObjectType()
export class UnlinkIdentityOutput {
  @Field(() => Boolean) ok: boolean;
}
