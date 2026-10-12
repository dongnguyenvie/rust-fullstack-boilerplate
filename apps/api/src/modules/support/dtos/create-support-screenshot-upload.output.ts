import { Field, ObjectType } from '@nestjs/graphql';
import { PresignedUploadModel } from '../../files/files.dto';

@ObjectType()
export class CreateSupportScreenshotUploadOutput {
  @Field(() => PresignedUploadModel)
  upload: PresignedUploadModel;
}
