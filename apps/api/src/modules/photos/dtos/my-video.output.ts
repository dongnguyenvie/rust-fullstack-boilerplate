import { Field, ObjectType } from '@nestjs/graphql';
import { ProfileVideoModel } from './profile-video.dto';

/** Null when the member has none. */
@ObjectType()
export class MyVideoOutput {
  @Field(() => ProfileVideoModel, { nullable: true })
  video: ProfileVideoModel | null;
}
