import { Field, ObjectType } from '@nestjs/graphql';
import { PresignedUploadModel } from '@modules/files';

@ObjectType()
export class CreateSupportScreenshotUploadOutput {
  @Field(() => PresignedUploadModel)
  upload: PresignedUploadModel;
}
