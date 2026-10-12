import { Field, ObjectType } from '@nestjs/graphql';
import { DataExport } from './me.dto';

@ObjectType()
export class RequestDataExportOutput {
  @Field(() => DataExport) dataExport: DataExport;
}
