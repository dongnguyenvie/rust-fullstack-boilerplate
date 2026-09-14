import { Resolver, Query, Mutation, Args } from '@nestjs/graphql';
import { RoleService } from './services/role.service';
import { PaginationInput } from '@modules/@shared/dtos/pagination.input';
import { PoliciesGuard } from '@core/guards/policies.guard';
import { PermissionKey } from '@repo/core';
import { CurrentUser } from '@core/decorators/current-user.decorator';
import {
  Admin_CreateRoleInput,
  Admin_UpdateRoleInput,
  Admin_SetRolePermissionsInput,
  Admin_RoleDataOutput,
  Admin_RolesPaginatedOutput,
  Admin_PermissionsPaginatedOutput,
} from './dtos/role.dto';

@Resolver()
export class RoleResolver {
  constructor(private readonly roleService: RoleService) {}

  @PoliciesGuard({ permissions: [PermissionKey.ADMIN_WRITE] })
  @Query(() => Admin_RolesPaginatedOutput, { description: 'List all roles' })
  async admin_getRoles(
    @Args('pagination', { nullable: true }) pagination?: PaginationInput,
  ): Promise<Admin_RolesPaginatedOutput> {
    return this.roleService.findAll(pagination);
  }

  @PoliciesGuard({ permissions: [PermissionKey.ADMIN_WRITE] })
  @Query(() => Admin_RoleDataOutput, { description: 'Get a single role by id' })
  async admin_getRole(@Args('id') id: string): Promise<Admin_RoleDataOutput> {
    return { data: await this.roleService.findOne(id) };
  }

  @PoliciesGuard({ permissions: [PermissionKey.ADMIN_WRITE] })
  @Query(() => Admin_PermissionsPaginatedOutput, { description: 'List the permission catalog' })
  async admin_getPermissions(
    @Args('pagination', { nullable: true }) pagination?: PaginationInput,
  ): Promise<Admin_PermissionsPaginatedOutput> {
    return this.roleService.listPermissions(pagination);
  }

  @PoliciesGuard({ permissions: [PermissionKey.ADMIN_WRITE] })
  @Query(() => Admin_RolesPaginatedOutput, { description: 'Get roles assigned to a user' })
  async admin_getUserRoles(
    @Args('userId') userId: string,
    @Args('pagination', { nullable: true }) pagination?: PaginationInput,
  ): Promise<Admin_RolesPaginatedOutput> {
    return this.roleService.findByUser(userId, pagination);
  }

  @PoliciesGuard({ permissions: [PermissionKey.ADMIN_WRITE] })
  @Mutation(() => Admin_RoleDataOutput, { description: 'Create a new role' })
  async admin_createRole(
    @Args('input') input: Admin_CreateRoleInput,
    @CurrentUser() user: { id: string },
  ): Promise<Admin_RoleDataOutput> {
    return { data: await this.roleService.create(input, user.id) };
  }

  @PoliciesGuard({ permissions: [PermissionKey.ADMIN_WRITE] })
  @Mutation(() => Admin_RoleDataOutput, { description: 'Update a role' })
  async admin_updateRole(
    @Args('id') id: string,
    @Args('input') input: Admin_UpdateRoleInput,
  ): Promise<Admin_RoleDataOutput> {
    return { data: await this.roleService.update(id, input) };
  }

  @PoliciesGuard({ permissions: [PermissionKey.ADMIN_WRITE] })
  @Mutation(() => Admin_RoleDataOutput, { description: 'Soft-delete a role' })
  async admin_deleteRole(
    @Args('id') id: string,
    @CurrentUser() actor: { id: string },
  ): Promise<Admin_RoleDataOutput> {
    return { data: await this.roleService.remove(id, actor.id) };
  }

  @PoliciesGuard({ permissions: [PermissionKey.ADMIN_WRITE] })
  @Mutation(() => Admin_RoleDataOutput, { description: "Replace a role's permission set" })
  async admin_setRolePermissions(@Args('input') input: Admin_SetRolePermissionsInput): Promise<Admin_RoleDataOutput> {
    return { data: await this.roleService.setPermissions(input.roleId, input.permissionKeys) };
  }

  @PoliciesGuard({ permissions: [PermissionKey.ADMIN_WRITE] })
  @Mutation(() => Admin_RoleDataOutput, {
    description: 'Make this the role granted to new self-signups',
  })
  async admin_setDefaultRole(@Args('id') id: string): Promise<Admin_RoleDataOutput> {
    return { data: await this.roleService.setDefault(id) };
  }

  @PoliciesGuard({ permissions: [PermissionKey.ADMIN_WRITE] })
  @Mutation(() => Admin_RoleDataOutput, { description: 'Assign a role to a user' })
  async admin_assignRoleToUser(
    @Args('userId') userId: string,
    @Args('roleId') roleId: string,
  ): Promise<Admin_RoleDataOutput> {
    return { data: await this.roleService.assignToUser(userId, roleId) };
  }

  @PoliciesGuard({ permissions: [PermissionKey.ADMIN_WRITE] })
  @Mutation(() => Admin_RoleDataOutput, { description: 'Remove a role from a user' })
  async admin_removeRoleFromUser(
    @Args('userId') userId: string,
    @Args('roleId') roleId: string,
  ): Promise<Admin_RoleDataOutput> {
    return { data: await this.roleService.removeFromUser(userId, roleId) };
  }
}
