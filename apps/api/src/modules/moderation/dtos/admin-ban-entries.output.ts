import { Field, ObjectType } from '@nestjs/graphql';
import { PageInfo } from '@modules/@shared/dtos/cursor-output.factory';
import { BanEntryModel } from './moderation.dto';

@ObjectType()
export class AdminBanEntriesOutput {
  @Field(() => [BanEntryModel])
  data: BanEntryModel[];

  @Field(() => PageInfo)
  pageInfo: PageInfo;
}
