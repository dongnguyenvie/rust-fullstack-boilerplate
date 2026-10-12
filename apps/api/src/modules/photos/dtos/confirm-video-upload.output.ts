import { Field, ObjectType } from '@nestjs/graphql';
import { ProfileVideoModel } from './profile-video.dto';

@ObjectType()
export class ConfirmVideoUploadOutput {
  @Field(() => ProfileVideoModel)
  video: ProfileVideoModel;
}
