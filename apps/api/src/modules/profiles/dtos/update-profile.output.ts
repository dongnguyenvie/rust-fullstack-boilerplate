import { Field, ObjectType } from '@nestjs/graphql';
import { MyProfile } from './profile.dto';

@ObjectType()
export class UpdateProfileOutput {
  @Field(() => MyProfile)
  profile: MyProfile;
}
