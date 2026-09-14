import './modules/@shared/enums/register-graphql-enums';

import { Module } from '@nestjs/common';
import { CoreModule } from './modules/@core/core.module';
import { AuthModule } from './modules/auth/auth.module';
import { QueueModule } from './modules/@queue/queue.module';
import { GraphqlModule } from './modules/@core/graphql/graphql.module';
import { RoleModule } from './modules/role/role.module';
import { SeedModule } from './modules/@core/seed/seed.module';
import { TwoFactorModule } from './modules/two-factor/two-factor.module';
import { AdminModule } from './modules/admin/admin.module';
import { FilesModule } from './modules/files/files.module';
import { AppController } from './app.controller';

@Module({
  imports: [
    CoreModule,
    AuthModule,
    QueueModule,
    GraphqlModule,
    // Feature modules
    RoleModule,
    SeedModule,
    TwoFactorModule,
    FilesModule,
    AdminModule,
  ],
  controllers: [AppController],
  providers: [],
})
export class AppModule {}
