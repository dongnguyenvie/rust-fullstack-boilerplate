import { Field, InputType } from '@nestjs/graphql';
import { IsString, MaxLength } from 'class-validator';

/** SUB-7: the Google Play product and the purchase token Billing hands the app. */
@InputType()
export class VerifyPlayPurchaseInput {
  @Field() @IsString() @MaxLength(200) productId: string;
  @Field() @IsString() @MaxLength(4_000) purchaseToken: string;
}
