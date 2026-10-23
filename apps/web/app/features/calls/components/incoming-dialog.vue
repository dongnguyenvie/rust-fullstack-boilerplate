<script setup lang="ts">
import { useCalls } from '../composables/use-calls';
import { Phone, PhoneOff } from 'lucide-vue-next';
import { useErrorMessage } from '~/core/graphql/composables/use-error-message';
import { callPhoto, type CallItem } from '../calls-types';
import { computed, ref, watch } from 'vue';
import { useI18n } from '#imports';
import { pushAlert } from '~/core/shell/alerts-store';
import { Avatar, AvatarFallback, AvatarImage } from '~/shared/ui/avatar';
import { Button } from '~/shared/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '~/shared/ui/dialog';

/**
 * CHA-118: a call ringing for me, over any `/app` page — the caller's first
 * photo and first name, "Incoming video call", Decline and Accept. Only the
 * two buttons close it (or the call stopping ringing); a click outside does not.
 */
const { t } = useI18n();
const errorMessage = useErrorMessage('calls');
const calls = useCalls();
const busy = ref(false);

// Kept through the closing animation, after `incoming` is cleared.
const shown = ref<CallItem | null>(null);
watch(calls.incoming, (call) => {
  if (call) shown.value = call;
});

const open = computed(() => !!calls.incoming.value);
const name = computed(() => shown.value?.other?.firstName ?? t('chat.someone'));
const photo = computed(() => callPhoto(shown.value?.other ?? null));

async function accept() {
  if (busy.value) return;
  busy.value = true;
  const failure = await calls.accept();
  busy.value = false;
  if (failure) pushAlert(errorMessage(failure), { status: 'info' });
}

async function decline() {
  if (busy.value) return;
  await calls.decline();
}
</script>

<template>
  <Dialog :open="open">
    <DialogContent
      class="max-w-xs rounded-xl"
      :show-close-button="false"
      @interact-outside.prevent
      @escape-key-down.prevent
    >
      <div class="flex flex-col items-center gap-3 pt-2 text-center">
        <Avatar class="size-28 ring-4 ring-primary/30 motion-safe:animate-pulse">
          <AvatarImage v-if="photo" :src="photo" :alt="name" />
          <AvatarFallback class="text-3xl">{{ name[0] }}</AvatarFallback>
        </Avatar>
        <DialogTitle class="text-xl">{{ name }}</DialogTitle>
        <DialogDescription>{{ $t('calls.incoming.title') }}</DialogDescription>
      </div>
      <div class="flex justify-center gap-8 pt-2">
        <div class="flex flex-col items-center gap-1.5">
          <Button
            variant="destructive"
            size="icon"
            class="size-14 rounded-full"
            :disabled="busy"
            :aria-label="$t('calls.incoming.decline')"
            @click="decline"
          >
            <PhoneOff class="size-6" />
          </Button>
          <span class="text-xs text-muted-foreground">{{ $t('calls.incoming.decline') }}</span>
        </div>
        <div class="flex flex-col items-center gap-1.5">
          <Button
            size="icon"
            class="size-14 rounded-full bg-like text-white shadow-md hover:bg-like/90"
            :disabled="busy"
            :aria-label="$t('calls.incoming.accept')"
            @click="accept"
          >
            <Phone class="size-6" />
          </Button>
          <span class="text-xs text-muted-foreground">{{ $t('calls.incoming.accept') }}</span>
        </div>
      </div>
    </DialogContent>
  </Dialog>
</template>
