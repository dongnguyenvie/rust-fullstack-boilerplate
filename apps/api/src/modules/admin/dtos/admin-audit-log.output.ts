import { Field, ObjectType } from '@nestjs/graphql';
import { PageInfo } from '@modules/@shared/dtos/cursor-output.factory';
import { AuditLogEntry } from './admin-audit.dto';

@ObjectType()
export class AdminAuditLogOutput {
  @Field(() => [AuditLogEntry])
  data: AuditLogEntry[];

  @Field(() => PageInfo)
  pageInfo: PageInfo;
}
