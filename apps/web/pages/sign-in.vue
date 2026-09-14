<script setup lang="ts">
import { ROUTES } from '~/config/routes';

definePageMeta({ layout: 'auth' });

const { t } = useI18n();
useHead({ title: () => `${t('pages.signIn.title')} · ${t('brand.name')}` });
</script>

<template>
  <Card class="w-full max-w-sm rounded-2xl">
    <CardHeader class="text-center">
      <CardTitle class="text-2xl font-extrabold tracking-tight">{{ $t('pages.signIn.title') }}</CardTitle>
      <CardDescription>{{ $t('pages.signIn.subtitle') }}</CardDescription>
    </CardHeader>
    <CardContent>
      <SharedEmptyState :title="$t('pages.signIn.emptyTitle')" :description="$t('pages.signIn.emptyBody')" />
    </CardContent>
    <CardFooter class="justify-center text-center text-xs text-muted-foreground">
      <i18n-t keypath="pages.signIn.consent" tag="p">
        <template #terms>
          <NuxtLink :to="ROUTES.public.terms" class="underline hover:text-foreground">{{ $t('nav.public.terms') }}</NuxtLink>
        </template>
        <template #privacy>
          <NuxtLink :to="ROUTES.public.privacy" class="underline hover:text-foreground">{{ $t('nav.public.privacy') }}</NuxtLink>
        </template>
      </i18n-t>
    </CardFooter>
  </Card>
</template>
