import { Field, ID, ObjectType } from '@nestjs/graphql';

@ObjectType()
export class CreateChatPhotoUploadOutput {
  /** Pass to `sendMessage` as `photoUploadId` after the PUT succeeds. */
  @Field(() => ID) uploadId: string;
  /** Presigned PUT URL; send the same Content-Type and Content-Length. */
  @Field() uploadUrl: string;
  @Field(() => Date) expiresAt: Date;
}
