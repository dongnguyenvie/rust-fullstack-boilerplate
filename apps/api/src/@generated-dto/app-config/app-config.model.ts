import { Field } from '@nestjs/graphql';
import { ObjectType } from '@nestjs/graphql';
import { ID } from '@nestjs/graphql';

@ObjectType()
export class AppConfig {
  @Field(() => ID, { defaultValue: 'default', nullable: false })
  id!: string;

  @Field(() => String, { nullable: true })
  minVersionIos!: string | null;

  @Field(() => String, { nullable: true })
  minVersionAndroid!: string | null;

  @Field(() => String, { nullable: true })
  latestVersionIos!: string | null;

  @Field(() => String, { nullable: true })
  latestVersionAndroid!: string | null;

  @Field(() => String, { nullable: true })
  storeUrlIos!: string | null;

  @Field(() => String, { nullable: true })
  storeUrlAndroid!: string | null;

  @Field(() => Boolean, { defaultValue: false, nullable: false })
  maintenanceEnabled!: boolean;

  @Field(() => String, { nullable: true })
  maintenanceMessageEn!: string | null;

  @Field(() => String, { nullable: true })
  maintenanceMessageVi!: string | null;

  @Field(() => Date, { nullable: true })
  maintenanceEndsAt!: Date | null;

  @Field(() => String, { nullable: true })
  updatedById!: string | null;

  @Field(() => Date, { nullable: false })
  updatedAt!: Date;

  @Field(() => Date, { nullable: false })
  createdAt!: Date;
}
