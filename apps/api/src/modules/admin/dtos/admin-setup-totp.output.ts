import { Field, ObjectType } from '@nestjs/graphql';

@ObjectType()
export class AdminSetupTotpOutput {
  @Field()
  otpauthUri: string;

  /** The base32 secret, for manual entry. */
  @Field()
  secret: string;
}
