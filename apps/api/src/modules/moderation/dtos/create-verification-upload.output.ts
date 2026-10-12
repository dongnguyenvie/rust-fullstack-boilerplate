import { Field, ObjectType } from '@nestjs/graphql';
import { VerificationUpload } from './verification.dto';

@ObjectType()
export class CreateVerificationUploadOutput {
  @Field(() => VerificationUpload)
  upload: VerificationUpload;
}
