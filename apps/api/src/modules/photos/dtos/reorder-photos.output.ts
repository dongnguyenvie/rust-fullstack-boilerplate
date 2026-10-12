import { Field, ObjectType } from '@nestjs/graphql';
import { PhotoModel } from './photo.dto';

@ObjectType()
export class ReorderPhotosOutput {
  @Field(() => [PhotoModel])
  photos: PhotoModel[];
}
