import { Field } from '@nestjs/graphql';
import { ObjectType } from '@nestjs/graphql';
import { ID } from '@nestjs/graphql';

@ObjectType()
export class EmailSuppression {
  @Field(() => ID, { nullable: false })
  emailHash!: string;

  /**
   * BOUNCE | COMPLAINT
   */
  @Field(() => String, { description: 'BOUNCE | COMPLAINT', nullable: false })
  reason!: string;

  @Field(() => Date, { nullable: false })
  createdAt!: Date;
}
