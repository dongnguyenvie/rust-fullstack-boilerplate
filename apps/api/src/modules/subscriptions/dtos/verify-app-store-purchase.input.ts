import { Field, InputType } from '@nestjs/graphql';
import { IsString, MaxLength } from 'class-validator';

/** SUB-7: the signed transaction (JWS) StoreKit hands the app. */
@InputType()
export class VerifyAppStorePurchaseInput {
  @Field() @IsString() @MaxLength(20_000) signedTransaction: string;
}
