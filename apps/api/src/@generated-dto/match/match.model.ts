import { Field } from '@nestjs/graphql';
import { ObjectType } from '@nestjs/graphql';
import { ID } from '@nestjs/graphql';

@ObjectType()
export class Match {

    @Field(() => ID, {nullable:false})
    id!: string;

    @Field(() => String, {nullable:false})
    userLowId!: string;

    @Field(() => String, {nullable:false})
    userHighId!: string;

    @Field(() => Date, {nullable:false})
    createdAt!: Date;

    /**
     * True if either of the two swipes was a super like.
     */
    @Field(() => Boolean, {defaultValue:false,description:'True if either of the two swipes was a super like.',nullable:false})
    isSuperLike!: boolean;

    /**
     * Set when the match ended; rows are kept so the pair never matches again (MAT-6).
     */
    @Field(() => Date, {description:'Set when the match ended; rows are kept so the pair never matches again (MAT-6).',nullable:true})
    unmatchedAt!: Date | null;

    /**
     * The member who unmatched or blocked; null for deletion and ban.
     */
    @Field(() => String, {description:'The member who unmatched or blocked; null for deletion and ban.',nullable:true})
    unmatchedBy!: string | null;

    /**
     * unmatch | block | deleted | banned (MAT-2). Never shown to the other member.
     */
    @Field(() => String, {description:'unmatch | block | deleted | banned (MAT-2). Never shown to the other member.',nullable:true})
    endedReason!: string | null;
}
