import { Field, ObjectType } from '@nestjs/graphql';
import { Place } from './passport.dto';

@ObjectType()
export class SearchPlacesOutput {
  @Field(() => [Place]) places: Place[];
}
