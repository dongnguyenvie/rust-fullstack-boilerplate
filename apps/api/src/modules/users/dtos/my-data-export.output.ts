import { Field, ObjectType } from '@nestjs/graphql';
import { DataExport } from './me.dto';

@ObjectType()
export class MyDataExportOutput {
  @Field(() => DataExport, { nullable: true }) dataExport: DataExport | null;
}
