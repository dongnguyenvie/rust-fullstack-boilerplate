import { Field, ObjectType } from '@nestjs/graphql';
import { DiscoverySettings } from './profile.dto';

@ObjectType()
export class MyDiscoverySettingsOutput {
  @Field(() => DiscoverySettings)
  settings: DiscoverySettings;
}
