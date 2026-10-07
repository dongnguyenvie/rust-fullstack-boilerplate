import { Field, ObjectType } from '@nestjs/graphql';
import { PageInfo } from '@modules/@shared/dtos/cursor-output.factory';
import { AdminUserListItem } from './admin-users.dto';

@ObjectType()
export class AdminUsersOutput {
  @Field(() => [AdminUserListItem])
  data: AdminUserListItem[];

  @Field(() => PageInfo)
  pageInfo: PageInfo;
}
