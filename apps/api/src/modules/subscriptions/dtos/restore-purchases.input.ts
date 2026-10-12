import { Field, InputType } from '@nestjs/graphql';
import { IsArray, IsOptional, IsString, MaxLength } from 'class-validator';
import { SubscriptionStore } from '@repo/core';

/** SUB-10: what the device's store still holds. */
@InputType()
export class RestorePurchasesInput {
  @Field(() => SubscriptionStore) store: SubscriptionStore;
  /** App Store: signed transactions (JWS) the device holds. */
  @Field(() => [String], { nullable: true })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  @MaxLength(20_000, { each: true })
  signedTransactions?: string[];
  /** Google Play purchase tokens. */
  @Field(() => [String], { nullable: true })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  @MaxLength(4_000, { each: true })
  purchaseTokens?: string[];
}
