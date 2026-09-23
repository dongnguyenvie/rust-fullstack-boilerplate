import { Field } from '@nestjs/graphql';
import { ObjectType } from '@nestjs/graphql';
import { ID } from '@nestjs/graphql';
import { GraphQLJSON } from 'graphql-type-json';
import { Float } from '@nestjs/graphql';

@ObjectType()
export class PhotoReview {

    @Field(() => ID, {nullable:false})
    id!: string;

    /**
     * PROFILE | CHAT
     */
    @Field(() => String, {description:'PROFILE | CHAT',nullable:false})
    kind!: string;

    @Field(() => String, {nullable:true})
    photoId!: string | null;

    @Field(() => String, {nullable:true})
    messageId!: string | null;

    /**
     * The photo's owner (sender for a chat photo).
     */
    @Field(() => String, {description:"The photo's owner (sender for a chat photo).",nullable:false})
    userId!: string;

    @Field(() => String, {nullable:false})
    storageKey!: string;

    @Field(() => String, {nullable:false})
    bucket!: string;

    /**
     * SCREENING | NEEDS_REVIEW | APPROVED | REJECTED
     */
    @Field(() => String, {defaultValue:'SCREENING',description:'SCREENING | NEEDS_REVIEW | APPROVED | REJECTED',nullable:false})
    status!: string;

    /**
     * NORMAL | URGENT
     */
    @Field(() => String, {defaultValue:'NORMAL',description:'NORMAL | URGENT',nullable:false})
    priority!: string;

    /**
     * stub | rekognition
     */
    @Field(() => String, {description:'stub | rekognition',nullable:false})
    provider!: string;

    /**
     * [{ name, parent, confidence }] as returned by the provider.
     */
    @Field(() => GraphQLJSON, {description:'[{ name, parent, confidence }] as returned by the provider.',nullable:true})
    labels!: any | null;

    @Field(() => Float, {nullable:true})
    topConfidence!: number | null;

    /**
     * Why it is in the queue or was rejected (label name, `screening_failed`, a moderator's reason key).
     */
    @Field(() => String, {description:"Why it is in the queue or was rejected (label name, `screening_failed`, a moderator's reason key).",nullable:true})
    reason!: string | null;

    /**
     * Set when a moderator decided; null for an automatic decision.
     */
    @Field(() => String, {description:'Set when a moderator decided; null for an automatic decision.',nullable:true})
    reviewedBy!: string | null;

    @Field(() => Date, {nullable:true})
    reviewedAt!: Date | null;

    @Field(() => Date, {nullable:false})
    createdAt!: Date;

    @Field(() => Date, {nullable:false})
    updatedAt!: Date;
}
