import { Field, ID, InputType } from '@nestjs/graphql';
import { Type } from 'class-transformer';
import { IsDate, IsUUID } from 'class-validator';

@InputType()
export class AdminScheduleCampaignInput {
  @Field(() => ID) @IsUUID() id: string;
  @Field() @Type(() => Date) @IsDate() scheduledAt: Date;
}
