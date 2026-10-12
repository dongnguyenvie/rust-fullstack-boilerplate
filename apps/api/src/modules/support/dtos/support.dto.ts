import { Field, ID, ObjectType } from '@nestjs/graphql';
import { SupportCategory, SupportRequestStatus } from '../support.constants';

@ObjectType('SupportRequest')
export class SupportRequestModel {
  @Field(() => ID) id: string;
  @Field(() => String, { nullable: true }) userId: string | null;
  @Field(() => String, { nullable: true }) email: string | null;
  /** Admin list only: the signed-in requester's account email and first name. */
  @Field(() => String, { nullable: true }) accountEmail: string | null;
  @Field(() => String, { nullable: true }) memberFirstName: string | null;
  @Field(() => SupportCategory) category: SupportCategory;
  @Field() message: string;
  @Field(() => String, { nullable: true }) appVersion: string | null;
  @Field(() => String, { nullable: true }) platform: string | null;
  @Field(() => String, { nullable: true }) locale: string | null;
  @Field(() => SupportRequestStatus) status: SupportRequestStatus;
  @Field(() => String, { nullable: true }) adminNote: string | null;
  /** APP-20b: signed read URL of the screenshot (10 min), or null. */
  @Field(() => String, { nullable: true }) attachmentUrl: string | null;
  @Field(() => Date, { nullable: true }) closedAt: Date | null;
  @Field(() => Date) createdAt: Date;
}
