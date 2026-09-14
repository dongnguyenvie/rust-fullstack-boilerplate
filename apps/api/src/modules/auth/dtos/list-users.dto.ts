import { User } from '@generated-dto/user/user.model';
import { createPaginatedOutput } from '@modules/@shared/dtos/data-output.factory';

export const Admin_GetUsersOutput = createPaginatedOutput(User, 'Admin_GetUsersOutput');
export type Admin_GetUsersOutput = InstanceType<typeof Admin_GetUsersOutput>;
