import { Field, ObjectType } from '@nestjs/graphql';
import { PhoneCountry } from '../member-auth.dto';

@ObjectType()
export class PhoneCountriesOutput {
  @Field(() => [PhoneCountry]) countries: PhoneCountry[];
}
