import { Field, InputType } from '@nestjs/graphql';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsArray, IsEnum, IsOptional, IsString, IsUUID } from 'class-validator';
import { PermissionKey } from '@repo/core';
import { Role } from '@generated-dto/role/role.model';
import { Permission } from '@generated-dto/permission/permission.model';
import { createDataOutput, createPaginatedOutput } from '@modules/@shared/dtos/data-output.factory';

@InputType()
export class Admin_CreateRoleInput {
  @Field()
  @ApiProperty({ example: 'host_operator' })
  @IsString()
  name: string;

  @Field({ nullable: true })
  @ApiPropertyOptional({ example: 'Photo reviewer' })
  @IsString()
  @IsOptional()
  description?: string;

  @Field(() => [PermissionKey], { defaultValue: [] })
  @ApiProperty({ enum: PermissionKey, isArray: true, example: [PermissionKey.REPORT_READ, PermissionKey.PHOTO_REVIEW] })
  @IsArray()
  @IsEnum(PermissionKey, { each: true })
  @IsOptional()
  permissionKeys?: PermissionKey[];
}

@InputType()
export class Admin_UpdateRoleInput {
  @Field({ nullable: true })
  @IsString()
  @IsOptional()
  name?: string;

  @Field({ nullable: true })
  @IsString()
  @IsOptional()
  description?: string;
}

@InputType()
export class Admin_SetRolePermissionsInput {
  @Field()
  @IsUUID()
  roleId: string;

  @Field(() => [PermissionKey], { defaultValue: [] })
  @ApiProperty({ enum: PermissionKey, isArray: true, example: [PermissionKey.REPORT_READ, PermissionKey.PHOTO_REVIEW] })
  @IsArray()
  @IsEnum(PermissionKey, { each: true })
  permissionKeys: PermissionKey[];
}

export const Admin_RoleDataOutput = createDataOutput(Role, 'Admin_RoleDataOutput');
export type Admin_RoleDataOutput = InstanceType<typeof Admin_RoleDataOutput>;

export const Admin_RolesPaginatedOutput = createPaginatedOutput(Role, 'Admin_RolesPaginatedOutput');
export type Admin_RolesPaginatedOutput = InstanceType<typeof Admin_RolesPaginatedOutput>;

export const Admin_PermissionsPaginatedOutput = createPaginatedOutput(
  Permission,
  'Admin_PermissionsPaginatedOutput',
);
export type Admin_PermissionsPaginatedOutput = InstanceType<typeof Admin_PermissionsPaginatedOutput>;
