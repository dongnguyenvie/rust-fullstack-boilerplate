import { Field, ObjectType } from '@nestjs/graphql';
import { MediaUpload } from './photo-upload.dto';

@ObjectType()
export class CreatePhotoUploadOutput {
  @Field(() => MediaUpload)
  upload: MediaUpload;
}
