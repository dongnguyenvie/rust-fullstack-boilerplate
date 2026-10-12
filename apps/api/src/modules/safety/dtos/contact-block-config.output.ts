import { Field, Int, ObjectType } from '@nestjs/graphql';

/** SAF-49: what the device needs to hash its contacts. */
@ObjectType()
export class ContactBlockConfigOutput {
  @Field() pepper: string;
  @Field() pepperVersion: string;
  @Field(() => Int) maxHashes: number;
}
