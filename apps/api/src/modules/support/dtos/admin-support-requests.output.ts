import { Field, Int, ObjectType } from '@nestjs/graphql';
import { PageInfo } from '@modules/@shared/dtos/cursor-output.factory';
import { SupportRequestModel } from './support.dto';

@ObjectType()
export class AdminSupportRequestsOutput {
  @Field(() => [SupportRequestModel])
  data: SupportRequestModel[];

  @Field(() => PageInfo)
  pageInfo: PageInfo;

  @Field(() => Int)
  totalCount: number;
}
