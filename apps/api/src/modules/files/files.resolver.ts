import { Args, Mutation, Resolver } from '@nestjs/graphql';
import type { StaffPrincipal } from '@core/auth/principals';
import { CurrentUser } from '@core/decorators/current-user.decorator';
import { PoliciesGuard } from '@core/guards/policies.guard';
import { CreatePresignedUploadInput } from './dtos/files.dto';
import { ConfirmFileUploadInput } from './dtos/confirm-file-upload.input';
import { ConfirmFileUploadOutput } from './dtos/confirm-file-upload.output';
import { CreatePresignedUploadOutput } from './dtos/create-presigned-upload.output';
import { FilesService } from './files.service';

@Resolver()
export class FilesResolver {
  constructor(private readonly files: FilesService) {}

  @PoliciesGuard()
  @Mutation(() => CreatePresignedUploadOutput)
  async createPresignedUpload(
    @CurrentUser() user: StaffPrincipal,
    @Args('input') input: CreatePresignedUploadInput,
  ): Promise<CreatePresignedUploadOutput> {
    return { upload: await this.files.createPresignedUpload(input, user.id) };
  }

  @PoliciesGuard()
  @Mutation(() => ConfirmFileUploadOutput)
  async confirmFileUpload(
    @CurrentUser() user: StaffPrincipal,
    @Args('input') input: ConfirmFileUploadInput,
  ): Promise<ConfirmFileUploadOutput> {
    return { file: await this.files.confirmUpload(input.id, user.id) };
  }
}
