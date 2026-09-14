import { Args, Mutation, Query, Resolver } from '@nestjs/graphql';
import { CurrentUser } from '../@core/decorators/current-user.decorator';
import { PoliciesGuard } from '../@core/guards/policies.guard';
import {
  CreatePresignedUploadInput,
  FileDataOutput,
  FileIdInput,
  PresignedUploadDataOutput,
} from './files.dto';
import { FilesService } from './files.service';

@Resolver()
export class FilesResolver {
  constructor(private readonly files: FilesService) {}

  @PoliciesGuard()
  @Mutation(() => PresignedUploadDataOutput)
  async createPresignedUpload(
    @CurrentUser() user: { id: string },
    @Args('input') input: CreatePresignedUploadInput,
  ) {
    return {
      data: await this.files.createPresignedUpload(input, user.id),
    };
  }

  @PoliciesGuard()
  @Mutation(() => FileDataOutput)
  async confirmFileUpload(@CurrentUser() user: { id: string }, @Args('input') input: FileIdInput) {
    return {
      data: await this.files.confirmUpload(input.id, user.id),
    };
  }

  @PoliciesGuard()
  @Query(() => FileDataOutput)
  async getFile(@CurrentUser() user: { id: string }, @Args('input') input: FileIdInput) {
    return {
      data: await this.files.getFile(input.id, user.id),
    };
  }

  @PoliciesGuard()
  @Mutation(() => Boolean)
  async deleteFile(@CurrentUser() user: { id: string }, @Args('input') input: FileIdInput) {
    return this.files.deleteFile(input.id, user.id);
  }
}
