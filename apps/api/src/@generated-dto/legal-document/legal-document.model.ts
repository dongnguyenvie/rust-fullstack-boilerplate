import { Field } from '@nestjs/graphql';
import { ObjectType } from '@nestjs/graphql';
import { ID } from '@nestjs/graphql';

@ObjectType()
export class LegalDocument {

    @Field(() => ID, {nullable:false})
    id!: string;

    /**
     * TERMS | PRIVACY | COMMUNITY_GUIDELINES
     */
    @Field(() => String, {description:'TERMS | PRIVACY | COMMUNITY_GUIDELINES',nullable:false})
    type!: string;

    /**
     * en | vi
     */
    @Field(() => String, {description:'en | vi',nullable:false})
    locale!: string;

    @Field(() => String, {nullable:false})
    version!: string;

    /**
     * Markdown.
     */
    @Field(() => String, {description:'Markdown.',nullable:false})
    content!: string;

    @Field(() => String, {nullable:true})
    publishedBy!: string | null;

    @Field(() => Date, {nullable:false})
    publishedAt!: Date;
}
