import { Field, ObjectType } from '@nestjs/graphql';

/** MKT-9: the rendered email in one locale. */
@ObjectType()
export class AdminCampaignPreviewOutput {
  @Field() subject: string;
  @Field() html: string;
}
