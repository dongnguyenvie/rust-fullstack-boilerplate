import { Field } from '@nestjs/graphql';
import { ObjectType } from '@nestjs/graphql';
import { ID } from '@nestjs/graphql';

@ObjectType()
export class Block {

    @Field(() => ID, {nullable:false})
    id!: string;

    @Field(() => String, {nullable:false})
    blockerId!: string;

    @Field(() => String, {nullable:false})
    blockedId!: string;

    @Field(() => Date, {nullable:false})
    createdAt!: Date;
}
