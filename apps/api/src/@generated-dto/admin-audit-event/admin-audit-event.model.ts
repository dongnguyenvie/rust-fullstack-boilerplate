import { Field } from '@nestjs/graphql';
import { ObjectType } from '@nestjs/graphql';
import { ID } from '@nestjs/graphql';
import { AdminAuditAction } from '@modules/admin/admin-audit-vocabulary';
import { AdminAuditEntity } from '@modules/admin/admin-audit-vocabulary';
import { GraphQLJSON } from 'graphql-type-json';
import { AdminAccount } from '../admin-account/admin-account.model';

/**
 * Append-only record of who changed what through an admin surface.
 * `beforeState`/`afterState` are redacted at write time — an audit log that
 * captures a member's phone number or message text has turned an accountability
 * control into a second copy of the data it was meant to protect.
 */
@ObjectType({
  description:
    "Append-only record of who changed what through an admin surface.\n`beforeState`/`afterState` are redacted at write time — an audit log that\ncaptures a member's phone number or message text has turned an accountability\ncontrol into a second copy of the data it was meant to protect.",
})
export class AdminAuditEvent {
  @Field(() => ID, { nullable: false })
  id!: string;

  /**
   * The AdminAccount that acted; null for system events.
   */
  @Field(() => String, {
    description: 'The AdminAccount that acted; null for system events.',
    nullable: true,
  })
  actorId!: string | null;

  @Field(() => AdminAuditAction, { nullable: false })
  action!: string;

  @Field(() => AdminAuditEntity, { nullable: false })
  entityType!: string;

  @Field(() => String, { nullable: true })
  entityId!: string | null;

  /**
   * The member the event is about, so a member's history is one indexed read.
   */
  @Field(() => String, {
    description: "The member the event is about, so a member's history is one indexed read.",
    nullable: true,
  })
  targetUserId!: string | null;

  /**
   * Ties an audit row to the request and to any provider call it caused.
   */
  @Field(() => String, {
    description: 'Ties an audit row to the request and to any provider call it caused.',
    nullable: true,
  })
  requestId!: string | null;

  @Field(() => GraphQLJSON, { nullable: true })
  beforeState!: any | null;

  @Field(() => GraphQLJSON, { nullable: true })
  afterState!: any | null;

  /**
   * Hashed, not stored raw: enough to spot one actor across events without
   * keeping an identifier nobody needs to read back.
   */
  @Field(() => String, {
    description:
      'Hashed, not stored raw: enough to spot one actor across events without\nkeeping an identifier nobody needs to read back.',
    nullable: true,
  })
  actorIpHash!: string | null;

  @Field(() => String, { nullable: true })
  userAgentHash!: string | null;

  @Field(() => Date, { nullable: false })
  createdAt!: Date;

  @Field(() => AdminAccount, { nullable: true })
  actor?: AdminAccount | null;
}
