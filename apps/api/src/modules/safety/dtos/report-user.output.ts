import { Field, ObjectType } from '@nestjs/graphql';

/** SAF-14: true means "Thanks, we'll review this". */
@ObjectType()
export class ReportUserOutput {
  @Field()
  ok: boolean;
}
