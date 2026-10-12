import { Field, ObjectType } from '@nestjs/graphql';

@ObjectType()
export class Maintenance {
  @Field() enabled: boolean;
  @Field(() => String, { nullable: true }) messageEn: string | null;
  @Field(() => String, { nullable: true }) messageVi: string | null;
  @Field(() => Date, { nullable: true }) endsAt: Date | null;
}

@ObjectType()
export class AppStatusOutput {
  /** The client is below the minimum version: block everything with an update screen (APP-22). */
  @Field() forceUpdate: boolean;
  /** Below the latest version but still supported: dismissible banner (APP-23). */
  @Field() softUpdate: boolean;
  @Field(() => Maintenance) maintenance: Maintenance;
  @Field(() => String, { nullable: true }) storeUrl: string | null;
}

@ObjectType('AppConfig')
export class AppConfigModel {
  @Field(() => String, { nullable: true }) minVersionIos: string | null;
  @Field(() => String, { nullable: true }) minVersionAndroid: string | null;
  @Field(() => String, { nullable: true }) latestVersionIos: string | null;
  @Field(() => String, { nullable: true }) latestVersionAndroid: string | null;
  @Field(() => String, { nullable: true }) storeUrlIos: string | null;
  @Field(() => String, { nullable: true }) storeUrlAndroid: string | null;
  @Field(() => Maintenance) maintenance: Maintenance;
  @Field(() => Date) updatedAt: Date;
}
