import { Field } from '@nestjs/graphql';
import { ObjectType } from '@nestjs/graphql';
import { ID } from '@nestjs/graphql';

@ObjectType()
export class Match {
  @Field(() => ID, { nullable: false })
  id!: string;

  @Field(() => String, { nullable: false })
  userLowId!: string;

  @Field(() => String, { nullable: false })
  userHighId!: string;

  @Field(() => Date, { nullable: false })
  createdAt!: Date;

  /**
   * True if either of the two swipes was a super like.
   */
  @Field(() => Boolean, {
    defaultValue: false,
    description: 'True if either of the two swipes was a super like.',
    nullable: false,
  })
  isSuperLike!: boolean;

  /**
   * Set when the match ended; rows are kept so the pair never matches again (MAT-6).
   */
  @Field(() => Date, {
    description: 'Set when the match ended; rows are kept so the pair never matches again (MAT-6).',
    nullable: true,
  })
  unmatchedAt!: Date | null;

  /**
   * The member who unmatched or blocked; null for deletion and ban.
   */
  @Field(() => String, {
    description: 'The member who unmatched or blocked; null for deletion and ban.',
    nullable: true,
  })
  unmatchedBy!: string | null;

  /**
   * unmatch | block | deleted | banned | expired (MAT-2, MAT-62). Never shown to the other member.
   */
  @Field(() => String, {
    description:
      'unmatch | block | deleted | banned | expired (MAT-2, MAT-62). Never shown to the other member.',
    nullable: true,
  })
  endedReason!: string | null;

  /**
   * When each member saw the match (MAT-12); null means the "new" dot is still on.
   * The second swiper counts as seen at creation because the swipe response shows them the modal.
   */
  @Field(() => Date, {
    description:
      'When each member saw the match (MAT-12); null means the "new" dot is still on.\nThe second swiper counts as seen at creation because the swipe response shows them the modal.',
    nullable: true,
  })
  seenByLowAt!: Date | null;

  @Field(() => Date, { nullable: true })
  seenByHighAt!: Date | null;

  /**
   * MAT-60..64: when the match ends unless someone writes; null once a message is sent, and for older matches.
   */
  @Field(() => Date, {
    description:
      'MAT-60..64: when the match ends unless someone writes; null once a message is sent, and for older matches.',
    nullable: true,
  })
  expiresAt!: Date | null;

  /**
   * MAT-64: the one extend per match.
   */
  @Field(() => Date, { description: 'MAT-64: the one extend per match.', nullable: true })
  extendedAt!: Date | null;

  @Field(() => String, { nullable: true })
  extendedBy!: string | null;
}
