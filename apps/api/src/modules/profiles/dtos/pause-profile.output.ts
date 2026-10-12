import { Field, ObjectType } from '@nestjs/graphql';
import { MyProfile } from './profile.dto';

@ObjectType()
export class PauseProfileOutput {
  @Field(() => MyProfile)
  profile: MyProfile;
}
