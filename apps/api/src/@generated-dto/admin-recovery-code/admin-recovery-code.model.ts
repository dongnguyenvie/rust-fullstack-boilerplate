import { Field } from '@nestjs/graphql';
import { ObjectType } from '@nestjs/graphql';
import { ID } from '@nestjs/graphql';
import { AdminAccount } from '../admin-account/admin-account.model';

@ObjectType()
export class AdminRecoveryCode {

    @Field(() => ID, {nullable:false})
    id!: string;

    @Field(() => String, {nullable:false})
    adminId!: string;

    @Field(() => String, {nullable:false})
    codeHash!: string;

    @Field(() => Date, {nullable:true})
    usedAt!: Date | null;

    @Field(() => Date, {nullable:false})
    createdAt!: Date;

    @Field(() => AdminAccount, {nullable:false})
    admin?: AdminAccount;
}
