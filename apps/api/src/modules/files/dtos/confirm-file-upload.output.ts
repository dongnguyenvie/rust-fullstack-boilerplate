import { Field, ObjectType } from '@nestjs/graphql';
import { FileModel } from '../files.dto';

@ObjectType()
export class ConfirmFileUploadOutput {
  @Field(() => FileModel)
  file: FileModel;
}
