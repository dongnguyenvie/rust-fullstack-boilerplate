import { Field, ObjectType } from '@nestjs/graphql';
import { DiscoverySettings } from './profile.dto';

@ObjectType()
export class UpdateDiscoverySettingsOutput {
  @Field(() => DiscoverySettings)
  settings: DiscoverySettings;
}
