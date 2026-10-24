import { Field, ObjectType } from '@nestjs/graphql';
import { FileModel } from '@modules/files';

@ObjectType()
export class ConfirmSupportScreenshotUploadOutput {
  @Field(() => FileModel)
  file: FileModel;
}
