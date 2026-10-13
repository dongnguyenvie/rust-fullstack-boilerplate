import { Field, ObjectType } from '@nestjs/graphql';
import { PageInfo } from '@shared/dtos/cursor-output.factory';
import { AuditLogEntry } from './admin-audit.dto';

@ObjectType()
export class AdminAuditLogOutput {
  @Field(() => [AuditLogEntry])
  data: AuditLogEntry[];

  @Field(() => PageInfo)
  pageInfo: PageInfo;
}
