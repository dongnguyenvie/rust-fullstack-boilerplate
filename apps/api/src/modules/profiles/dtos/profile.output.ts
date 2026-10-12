import { Field, ObjectType } from '@nestjs/graphql';
import { PublicProfile } from './profile.dto';

@ObjectType()
export class ProfileOutput {
  @Field(() => PublicProfile)
  profile: PublicProfile;
}
