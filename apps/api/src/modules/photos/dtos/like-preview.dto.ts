import { Field, ObjectType } from '@nestjs/graphql';

/** MAT-27: a server-blurred tile. No user id, name, age or original photo URL. */
@ObjectType()
export class LikePreview {
  @Field(() => String, { nullable: true }) imageUrl: string | null;
}
