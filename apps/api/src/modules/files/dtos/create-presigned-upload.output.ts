import { Field, ObjectType } from '@nestjs/graphql';
import { PresignedUploadModel } from '../files.dto';

@ObjectType()
export class CreatePresignedUploadOutput {
  @Field(() => PresignedUploadModel)
  upload: PresignedUploadModel;
}
