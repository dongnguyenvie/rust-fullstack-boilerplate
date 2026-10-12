import { Field, ObjectType } from '@nestjs/graphql';
import { FileModel } from '../../files/files.dto';

@ObjectType()
export class ConfirmSupportScreenshotUploadOutput {
  @Field(() => FileModel)
  file: FileModel;
}
