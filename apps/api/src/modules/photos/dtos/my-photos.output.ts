import { Field, ObjectType } from '@nestjs/graphql';
import { PhotoModel } from './photo.dto';

/** Every moderation status, in position order. */
@ObjectType()
export class MyPhotosOutput {
  @Field(() => [PhotoModel])
  photos: PhotoModel[];
}
