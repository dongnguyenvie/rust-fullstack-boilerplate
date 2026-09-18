import { ApolloDriver, ApolloDriverConfig } from '@nestjs/apollo';
import { Global, Module } from '@nestjs/common';
import { GraphQLModule } from '@nestjs/graphql';
import { GraphqlConfigService } from './graphql-config.service';
import { HealthResolver } from './health.resolver';
import { PubSubModule } from './pubsub.module';

// @Global() makes GraphQLModule (and its GraphQLSchemaHost provider) available
// to all feature modules without needing to import GraphqlModule explicitly.
@Global()
@Module({
  imports: [
    PubSubModule,
    GraphQLModule.forRootAsync<ApolloDriverConfig>({
      driver: ApolloDriver,
      useClass: GraphqlConfigService,
    }),
  ],
  providers: [HealthResolver],
  exports: [GraphQLModule, PubSubModule],
})
export class GraphqlModule {}
