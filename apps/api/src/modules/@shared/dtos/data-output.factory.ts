import { Field, ObjectType } from '@nestjs/graphql';
import { Type } from '@nestjs/common';

/** Creates a GraphQL ObjectType that wraps a single item in { data: T } */
export function createDataOutput<T>(ItemClass: Type<T>, typeName: string) {
  @ObjectType(typeName)
  class DataWrapper {
    @Field(() => ItemClass)
    data: T;
  }
  return DataWrapper;
}
