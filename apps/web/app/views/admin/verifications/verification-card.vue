<script setup lang="ts">
import { Check, X } from 'lucide-vue-next';
import { ROUTES } from '~/core/navigation/routes';
import type { VerificationQueueRow } from '~/features/admin-queues/composables/use-verification-queue';
import { useQueueAge } from '~/features/admin-queues/composables/use-queue-age';
import { NuxtLink } from '#components';
import { Badge } from '~/shared/ui/badge';
import { Button } from '~/shared/ui/button';
import { Card } from '~/shared/ui/card';

/** The verification request on screen: pose, selfie next to the member's photos, approve / reject. */
defineProps<{
  current: VerificationQueueRow;
  busy: boolean;
  count: number;
  hasMore: boolean;
  heldByOther: boolean;
  holder: string;
  working: boolean;
}>();
defineEmits<{ approve: []; reject: [] }>();

const age = useQueueAge();
</script>

<template>
  <Card class="gap-4 p-4" :class="{ 'opacity-60': busy }">
    <div class="flex flex-wrap items-center justify-between gap-2">
      <div class="space-y-1">
        <p class="text-lg font-semibold">
          {{ $t(`admin.queues.verification.poses.${current.pose}`) }}
        </p>
        <p class="flex flex-wrap items-center gap-x-2 text-sm text-muted-foreground">
          <NuxtLink :to="ROUTES.admin.userDetail(current.userId)" class="underline-offset-2 hover:underline">
            {{ current.userName }}
          </NuxtLink>
          <span>· {{ age(current.submittedAt) }}</span>
          <span v-if="current.previousRejections">
            · {{ $t('admin.queues.verification.rejections', { count: current.previousRejections }) }}
          </span>
        </p>
      </div>
      <div class="flex flex-wrap gap-1">
        <Badge variant="secondary">{{ $t(`admin.queues.verification.method.${current.method}`) }}</Badge>
        <Badge v-if="current.similarity !== null" variant="outline">
          {{ $t('admin.queues.verification.similarity', { value: Math.round(current.similarity ?? 0) }) }}
        </Badge>
        <Badge variant="outline">{{ count }}{{ hasMore ? '+' : '' }}</Badge>
      </div>
    </div>

    <p v-if="heldByOther" class="text-sm text-warning">
      {{ $t('admin.queues.claim.heldBy', { name: holder }) }}
    </p>

    <div class="grid gap-4 md:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
      <div class="space-y-1">
        <p class="text-xs font-medium uppercase text-muted-foreground">
          {{ $t('admin.queues.verification.selfie') }}
        </p>
        <a v-if="current.selfieUrl" :href="current.selfieUrl" target="_blank" rel="noopener noreferrer">
          <img :src="current.selfieUrl" alt="" class="aspect-[3/4] w-full rounded-md bg-muted object-cover" />
        </a>
      </div>
      <div class="space-y-1">
        <p class="text-xs font-medium uppercase text-muted-foreground">
          {{ $t('admin.queues.verification.photos') }}
        </p>
        <div class="grid grid-cols-2 gap-2">
          <a
            v-for="photo in current.photos"
            :key="photo.id"
            :href="photo.url"
            target="_blank"
            rel="noopener noreferrer"
          >
            <img
              :src="photo.url"
              alt=""
              class="aspect-[3/4] w-full rounded-md bg-muted object-cover"
              loading="lazy"
            />
          </a>
        </div>
      </div>
    </div>

    <div class="grid grid-cols-2 gap-2">
      <Button variant="outline" :disabled="heldByOther || working" @click="$emit('approve')">
        <Check class="mr-1 size-4" /> {{ $t('admin.queues.verification.approve') }}
      </Button>
      <Button variant="destructive" :disabled="heldByOther || working" @click="$emit('reject')">
        <X class="mr-1 size-4" /> {{ $t('admin.queues.verification.reject') }}
      </Button>
    </div>
  </Card>
</template>
