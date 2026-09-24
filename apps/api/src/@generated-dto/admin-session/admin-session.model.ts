import { Field } from '@nestjs/graphql';
import { ObjectType } from '@nestjs/graphql';
import { ID } from '@nestjs/graphql';
import { HideField } from '@nestjs/graphql';
import { AdminAccount } from '../admin-account/admin-account.model';

@ObjectType()
export class AdminSession {

    @Field(() => ID, {nullable:false})
    id!: string;

    @Field(() => String, {nullable:false})
    adminId!: string;

    @HideField()
    refreshTokenHash!: string;

    @HideField()
    previousRefreshTokenHash!: string | null;

    @Field(() => Date, {nullable:false})
    expiresAt!: Date;

    @Field(() => Date, {nullable:true})
    revokedAt!: Date | null;

    @Field(() => Date, {nullable:false})
    lastUsedAt!: Date;

    @Field(() => String, {nullable:true})
    ip!: string | null;

    @Field(() => String, {nullable:true})
    userAgent!: string | null;

    @Field(() => Date, {nullable:false})
    createdAt!: Date;

    @Field(() => AdminAccount, {nullable:false})
    admin?: AdminAccount;
}
