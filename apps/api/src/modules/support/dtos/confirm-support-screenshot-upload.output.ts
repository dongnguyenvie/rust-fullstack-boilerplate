import { Field, ObjectType } from '@nestjs/graphql';
import { FileModel } from '@modules/files/dtos/files.dto';

@ObjectType()
export class ConfirmSupportScreenshotUploadOutput {
  @Field(() => FileModel)
  file: FileModel;
}
