import { Field } from '@nestjs/graphql';
import { ObjectType } from '@nestjs/graphql';
import { ID } from '@nestjs/graphql';
import { HideField } from '@nestjs/graphql';
import { Int } from '@nestjs/graphql';
import { MemberStatus } from '@repo/core';
import { TwoFactorMethod } from '@repo/core';
import { UserRole } from '../user-role/user-role.model';
import { TwoFactorChallenge } from '../two-factor-challenge/two-factor-challenge.model';
import { AdminAuditEvent } from '../admin-audit-event/admin-audit-event.model';
import { Identity } from '../identity/identity.model';
import { Session } from '../session/session.model';
import { Consent } from '../consent/consent.model';
import { UserCount } from './user-count.output';

@ObjectType()
export class User {

    @Field(() => ID, {nullable:false})
    id!: string;

    @Field(() => String, {nullable:false})
    email!: string;

    @Field(() => String, {nullable:true})
    phone!: string | null;

    /**
     * Staff only: members sign in with OTP or Google / Apple and have no password.
     */
    @HideField()
    password!: string | null;

    @Field(() => String, {nullable:true})
    name!: string | null;

    @Field(() => [Int], {nullable:true})
    privileges!: Array<number>;

    @Field(() => Boolean, {defaultValue:true,nullable:false})
    isActive!: boolean;

    @Field(() => Date, {nullable:false})
    createdAt!: Date;

    @Field(() => Date, {nullable:false})
    updatedAt!: Date;

    @Field(() => Date, {nullable:true})
    deletedAt!: Date | null;

    @Field(() => MemberStatus, {defaultValue:'ONBOARDING',nullable:false})
    status!: string;

    @Field(() => Date, {nullable:true})
    suspendedUntil!: Date | null;

    @Field(() => Boolean, {defaultValue:false,nullable:false})
    twoFactorEnabled!: boolean;

    @Field(() => TwoFactorMethod, {nullable:true})
    twoFactorMethod!: string | null;

    @HideField()
    twoFactorSecret!: string | null;

    @Field(() => Date, {nullable:true})
    twoFactorEnabledAt!: Date | null;

    @Field(() => [UserRole], {nullable:true})
    userRoles?: Array<UserRole>;

    @Field(() => [TwoFactorChallenge], {nullable:true})
    twoFactorChallenges?: Array<TwoFactorChallenge>;

    @Field(() => [AdminAuditEvent], {nullable:true})
    adminAuditEvents?: Array<AdminAuditEvent>;

    @Field(() => [Identity], {nullable:true})
    identities?: Array<Identity>;

    @Field(() => [Session], {nullable:true})
    sessions?: Array<Session>;

    @Field(() => [Consent], {nullable:true})
    consents?: Array<Consent>;

    @Field(() => UserCount, {nullable:false})
    _count?: UserCount;
}
