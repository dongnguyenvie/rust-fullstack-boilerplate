import { Field, ObjectType } from '@nestjs/graphql';
import { PresignedUploadModel } from '@modules/files/dtos/files.dto';

@ObjectType()
export class CreateSupportScreenshotUploadOutput {
  @Field(() => PresignedUploadModel)
  upload: PresignedUploadModel;
}
