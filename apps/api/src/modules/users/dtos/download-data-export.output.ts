import { Field, ObjectType } from '@nestjs/graphql';

@ObjectType()
export class DownloadDataExportOutput {
  @Field(() => String) url: string;
}
