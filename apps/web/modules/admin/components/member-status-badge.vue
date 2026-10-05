<script setup lang="ts">
import type { MemberStatus } from '~/graphql/graphql';
import { MEMBER_STATUS_BADGE } from '../admin-status';

defineProps<{ status: MemberStatus }>();
</script>

<template>
  <Badge v-bind="MEMBER_STATUS_BADGE[status]">
    {{ $t(`admin.memberStatus.${status}`) }}
  </Badge>
</template>
