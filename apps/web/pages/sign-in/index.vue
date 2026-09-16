<script setup lang="ts">
import { ROUTES } from '~/config/routes';
import type { EmailChallenge } from '~/modules/auth/auth-types';

definePageMeta({ layout: 'auth' });

const { t } = useI18n();
useHead({ title: () => `${t('auth.signInTitle')} · ${t('brand.name')}` });

/** Email first, then the code sent to it (ACC-102). */
const challenge = ref<EmailChallenge | null>(null);
const lastEmail = ref('');

function onSent(next: EmailChallenge) {
  lastEmail.value = next.email;
  challenge.value = next;
}
</script>

<template>
  <Card class="w-full max-w-sm rounded-2xl">
    <CardHeader class="text-center">
      <CardTitle class="text-2xl font-extrabold tracking-tight">
        {{ challenge ? $t('auth.code.title') : $t('auth.signInTitle') }}
      </CardTitle>
      <CardDescription>{{ challenge ? $t('auth.code.subtitle') : $t('auth.subtitle') }}</CardDescription>
    </CardHeader>
    <CardContent class="flex flex-col gap-5">
      <template v-if="challenge">
        <AuthCodeStep :challenge="challenge" @back="challenge = null" @resent="onSent" />
      </template>
      <template v-else>
        <AuthProviderButtons />
        <div class="flex items-center gap-3 text-xs uppercase text-muted-foreground">
          <Separator class="flex-1" />
          <span>{{ $t('auth.or') }}</span>
          <Separator class="flex-1" />
        </div>
        <AuthEmailStep :initial-email="lastEmail" @sent="onSent" />
      </template>
    </CardContent>
    <CardFooter class="flex flex-col gap-2">
      <AuthLegalNote />
      <!-- ACC-46: no other identity, no self-service recovery. -->
      <NuxtLink :to="ROUTES.public.support" class="text-xs text-muted-foreground underline hover:text-foreground">
        {{ $t('auth.troubleSigningIn') }}
      </NuxtLink>
    </CardFooter>
  </Card>
</template>
