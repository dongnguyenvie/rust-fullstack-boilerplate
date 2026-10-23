<script setup lang="ts">
import type { useProfileEditor } from '~/features/profile/composables/use-profile-editor';
import SharedFormError from '~/shared/components/form-error.vue';
import { Button } from '~/shared/ui/button';

/** Sticky save bar for the profile form (`#profile-form`): discard and save. */
defineProps<{ editor: ReturnType<typeof useProfileEditor>; errorMessage: string | null }>();
</script>

<template>
  <div
    v-if="editor.form.value && (editor.dirty.value || editor.saving.value || errorMessage)"
    class="sticky bottom-[calc(4.75rem+env(safe-area-inset-bottom))] z-(--z-sticky) flex flex-col gap-2 rounded-xl border border-border bg-card/95 p-3 shadow-md backdrop-blur md:bottom-4 lg:ml-auto lg:w-[calc((100%-2rem)*7/12)]"
  >
    <SharedFormError :message="errorMessage" />
    <div class="flex items-center justify-end gap-2">
      <Button
        type="button"
        variant="ghost"
        :disabled="!editor.dirty.value || editor.saving.value"
        @click="editor.discard()"
      >
        {{ $t('profile.discard') }}
      </Button>
      <Button
        type="submit"
        form="profile-form"
        variant="primary"
        class="px-6"
        :disabled="!editor.canSave.value"
      >
        {{ editor.saving.value ? $t('profile.saving') : $t('profile.save') }}
      </Button>
    </div>
  </div>
</template>
