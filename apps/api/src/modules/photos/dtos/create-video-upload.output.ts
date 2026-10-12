import { Field, ObjectType } from '@nestjs/graphql';
import { MediaUpload } from './photo-upload.dto';

@ObjectType()
export class CreateVideoUploadOutput {
  @Field(() => MediaUpload)
  upload: MediaUpload;
}
