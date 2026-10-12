import { Field, ObjectType } from '@nestjs/graphql';
import { PhotoModel } from './photo.dto';

@ObjectType()
export class ConfirmPhotoUploadOutput {
  @Field(() => PhotoModel)
  photo: PhotoModel;
}
