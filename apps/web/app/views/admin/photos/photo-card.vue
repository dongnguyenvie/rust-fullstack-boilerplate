<script setup lang="ts">
import { Check, X } from 'lucide-vue-next';
import { ROUTES } from '~/core/navigation/routes';
import { PhotoReviewKind, ModerationPriority } from '~/graphql';
import type { PhotoQueueRow } from '~/features/admin-queues/composables/use-photo-queue';
import { percent } from '~/features/admin-queues/queue-format';
import { useQueueAge } from '~/features/admin-queues/composables/use-queue-age';
import { computed } from 'vue';
import { NuxtLink } from '#components';
import { Badge } from '~/shared/ui/badge';
import { Button } from '~/shared/ui/button';
import { Card } from '~/shared/ui/card';
import { Checkbox } from '~/shared/ui/checkbox';

/** One photo / video in the review grid: screening labels, owner link, select, approve and reject. */
const props = defineProps<{
  row: PhotoQueueRow;
  focused: boolean;
  selected: boolean;
  heldByOther: boolean;
  working: boolean;
}>();
defineEmits<{ focus: []; toggle: []; approve: []; reject: [] }>();

const age = useQueueAge();

/** Top-level labels first, each with its confidence; the label that queued it is highlighted. */
const labels = computed(() => [...props.row.labels].sort((a, b) => b.confidence - a.confidence));
</script>

<template>
  <Card
    :id="`photo-${row.id}`"
    class="gap-3 overflow-hidden py-0 transition-shadow"
    :class="[focused ? 'ring-2 ring-primary' : '', heldByOther ? 'opacity-60' : '']"
    @click="$emit('focus')"
  >
    <div class="relative">
      <!-- MOD-74: a video item plays muted in place of the image. -->
      <video
        v-if="row.kind === PhotoReviewKind.VIDEO"
        :src="row.imageUrl"
        class="aspect-[3/4] w-full bg-muted object-cover"
        controls
        muted
        loop
        playsinline
        preload="metadata"
        @click.stop
      />
      <a v-else :href="row.imageUrl" target="_blank" rel="noopener noreferrer" @click.stop>
        <img :src="row.imageUrl" alt="" class="aspect-[3/4] w-full bg-muted object-cover" loading="lazy" />
      </a>
      <div class="absolute left-2 top-2 rounded bg-background/80 p-1" @click.stop>
        <Checkbox
          :model-value="selected"
          :disabled="heldByOther"
          :aria-label="$t('admin.queues.photo.select')"
          @update:model-value="$emit('toggle')"
        />
      </div>
      <div class="absolute right-2 top-2 flex flex-wrap justify-end gap-1">
        <Badge v-if="row.priority === ModerationPriority.URGENT" variant="soft" tone="danger">{{
          $t('admin.queues.report.urgent')
        }}</Badge>
        <Badge variant="secondary">{{ $t(`admin.queues.photo.kind.${row.kind}`) }}</Badge>
      </div>
    </div>

    <div class="space-y-2 px-3 text-sm">
      <div class="flex flex-wrap gap-1">
        <Badge
          v-for="label in labels"
          :key="`${label.parent}/${label.name}`"
          :variant="label.name === row.reason ? 'destructive' : 'outline'"
        >
          {{ label.name }} {{ percent(label.confidence) }}
        </Badge>
        <Badge v-if="row.labels.length === 0 && row.reason" variant="destructive">
          {{
            $te(`admin.queues.photo.screeningReason.${row.reason}`)
              ? $t(`admin.queues.photo.screeningReason.${row.reason}`)
              : row.reason
          }}
        </Badge>
      </div>
      <p v-if="row.faceCount !== null" class="text-xs text-muted-foreground">
        {{ $t('admin.queues.photo.faces', { count: row.faceCount }) }}
      </p>
      <p class="flex flex-wrap items-center gap-x-2 text-xs text-muted-foreground">
        <NuxtLink
          :to="ROUTES.admin.userDetail(row.userId)"
          class="underline-offset-2 hover:underline"
          @click.stop
        >
          {{ $t('admin.queues.photo.owner') }}
        </NuxtLink>
        <span v-if="row.ownerRejections"
          >· {{ $t('admin.queues.photo.rejections', { count: row.ownerRejections }) }}</span
        >
        <span>· {{ age(row.createdAt) }}</span>
      </p>
      <p v-if="heldByOther" class="text-xs text-warning">
        {{ $t('admin.queues.claim.heldBy', { name: row.claim?.moderatorName }) }}
      </p>
    </div>

    <div class="grid grid-cols-2 gap-2 px-3 pb-3">
      <Button size="sm" variant="outline" :disabled="heldByOther || working" @click.stop="$emit('approve')">
        <Check class="mr-1 size-4" /> {{ $t('admin.queues.photo.approve') }}
      </Button>
      <Button
        size="sm"
        variant="destructive"
        :disabled="heldByOther || working"
        @click.stop="$emit('reject')"
      >
        <X class="mr-1 size-4" /> {{ $t('admin.queues.photo.reject') }}
      </Button>
    </div>
  </Card>
</template>
