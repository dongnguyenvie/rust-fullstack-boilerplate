import { Field, ObjectType } from '@nestjs/graphql';
import { MyProfile } from './profile.dto';

@ObjectType()
export class MyProfileOutput {
  @Field(() => MyProfile)
  profile: MyProfile;
}
