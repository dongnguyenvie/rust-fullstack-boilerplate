import { Field, ObjectType } from '@nestjs/graphql';
import { BanAppeal } from './appeal.dto';

@ObjectType()
export class SubmitBanAppealOutput {
  @Field(() => BanAppeal)
  appeal: BanAppeal;
}
