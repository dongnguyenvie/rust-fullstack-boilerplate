import { Field } from '@nestjs/graphql';
import { ObjectType } from '@nestjs/graphql';
import { Int } from '@nestjs/graphql';

@ObjectType()
export class ModerationActionCount {

    @Field(() => Int, {nullable:false})
    banEntries?: number;
}
