<script setup lang="ts">
import type { MemberStatus } from '~/graphql/graphql';
import { MEMBER_STATUS_BADGE } from '../admin-status';

defineProps<{ status: MemberStatus }>();
</script>

<template>
  <Badge :variant="MEMBER_STATUS_BADGE[status].variant" :class="MEMBER_STATUS_BADGE[status].class">
    {{ $t(`admin.memberStatus.${status}`) }}
  </Badge>
</template>
