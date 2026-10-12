import { Field, ObjectType } from '@nestjs/graphql';
import { BanEntryModel } from './moderation.dto';

@ObjectType()
export class AdminAddBanEntryOutput {
  @Field(() => BanEntryModel)
  entry: BanEntryModel;
}
