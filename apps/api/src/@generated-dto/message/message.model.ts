import { Field } from '@nestjs/graphql';
import { ObjectType } from '@nestjs/graphql';
import { ID } from '@nestjs/graphql';
import { Conversation } from '../conversation/conversation.model';

@ObjectType()
export class Message {

    @Field(() => ID, {nullable:false})
    id!: string;

    @Field(() => String, {nullable:false})
    conversationId!: string;

    @Field(() => String, {nullable:false})
    senderId!: string;

    /**
     * TEXT | PHOTO
     */
    @Field(() => String, {description:'TEXT | PHOTO',nullable:false})
    kind!: string;

    @Field(() => String, {nullable:true})
    text!: string | null;

    @Field(() => String, {nullable:true})
    photoFileId!: string | null;

    @Field(() => String, {nullable:true})
    photoKey!: string | null;

    @Field(() => String, {nullable:true})
    photoBucket!: string | null;

    /**
     * PENDING | APPROVED | REJECTED
     */
    @Field(() => String, {description:'PENDING | APPROVED | REJECTED',nullable:true})
    photoStatus!: string | null;

    @Field(() => String, {nullable:false})
    clientMessageId!: string;

    @Field(() => Date, {nullable:false})
    createdAt!: Date;

    @Field(() => Date, {nullable:true})
    deletedAt!: Date | null;

    @Field(() => Conversation, {nullable:false})
    conversation?: Conversation;
}
