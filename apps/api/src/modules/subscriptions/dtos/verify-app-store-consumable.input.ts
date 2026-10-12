import { Field, InputType } from '@nestjs/graphql';
import { IsString, MaxLength } from 'class-validator';

/** SUB-42: the signed transaction (JWS) StoreKit hands the app. */
@InputType()
export class VerifyAppStoreConsumableInput {
  @Field() @IsString() @MaxLength(20_000) signedTransaction: string;
}
