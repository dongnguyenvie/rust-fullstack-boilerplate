import { Field } from '@nestjs/graphql';
import { ObjectType } from '@nestjs/graphql';
import { ID } from '@nestjs/graphql';
import { ModerationAction } from '../moderation-action/moderation-action.model';

@ObjectType()
export class BanEntry {

    @Field(() => ID, {nullable:false})
    id!: string;

    /**
     * EMAIL | PROVIDER_SUBJECT | PHONE
     */
    @Field(() => String, {description:'EMAIL | PROVIDER_SUBJECT | PHONE',nullable:false})
    kind!: string;

    @Field(() => String, {nullable:false})
    valueHash!: string;

    @Field(() => String, {nullable:false})
    reason!: string;

    @Field(() => String, {nullable:true})
    note!: string | null;

    @Field(() => String, {nullable:true})
    userId!: string | null;

    /**
     * The `BAN` that wrote it; `restore` removes these (MOD-22). Null when added by hand.
     */
    @Field(() => String, {description:'The `BAN` that wrote it; `restore` removes these (MOD-22). Null when added by hand.',nullable:true})
    actionId!: string | null;

    @Field(() => String, {nullable:true})
    actorId!: string | null;

    @Field(() => Date, {nullable:false})
    createdAt!: Date;

    @Field(() => ModerationAction, {nullable:true})
    action?: ModerationAction | null;
}
