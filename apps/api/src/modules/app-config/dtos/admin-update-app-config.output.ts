import { Field, ObjectType } from '@nestjs/graphql';
import { AppConfigModel } from './app-config.dto';

@ObjectType()
export class AdminUpdateAppConfigOutput {
  @Field(() => AppConfigModel) appConfig: AppConfigModel;
}
