import { Field, ObjectType } from '@nestjs/graphql';
import { PhoneCountry } from '../../dtos/member-auth.dto';

@ObjectType()
export class PhoneCountriesOutput {
  @Field(() => [PhoneCountry]) countries: PhoneCountry[];
}
