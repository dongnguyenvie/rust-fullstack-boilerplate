import { Field } from '@nestjs/graphql';
import { ObjectType } from '@nestjs/graphql';
import { ID } from '@nestjs/graphql';
import { Int } from '@nestjs/graphql';

@ObjectType()
export class DiscoverySettings {

    @Field(() => ID, {nullable:false})
    userId!: string;

    @Field(() => Int, {defaultValue:80,nullable:false})
    maxDistanceKm!: number;

    @Field(() => Int, {defaultValue:18,nullable:false})
    ageMin!: number;

    /**
     * 80 means "80 and over" (PRO-51)
     */
    @Field(() => Int, {defaultValue:80,description:'80 means "80 and over" (PRO-51)',nullable:false})
    ageMax!: number;

    @Field(() => Boolean, {defaultValue:true,nullable:false})
    widenWhenEmpty!: boolean;

    @Field(() => Date, {nullable:false})
    createdAt!: Date;

    @Field(() => Date, {nullable:false})
    updatedAt!: Date;
}
