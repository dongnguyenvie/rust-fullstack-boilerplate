import { Field, ObjectType } from '@nestjs/graphql';
import { MyProfile } from './profile.dto';

@ObjectType()
export class ResumeProfileOutput {
  @Field(() => MyProfile)
  profile: MyProfile;
}
