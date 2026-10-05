<script setup lang="ts">
import { ArrowLeft } from 'lucide-vue-next';
import { ROUTES } from '~/config/routes';

definePageMeta({ layout: 'app' });

/** Settings → Download my data (ACC-145); the "your data is ready" email links here (ACC-142). */
const { t } = useI18n();
useHead({ title: () => t('settings.dataExport.title') });
</script>

<template>
  <div class="mx-auto flex w-full max-w-xl flex-col gap-6 px-4 py-6 md:px-8">
    <header class="flex items-center gap-3">
      <Button variant="ghost" size="icon" as-child>
        <NuxtLink :to="ROUTES.app.settings" :aria-label="$t('settings.title')">
          <ArrowLeft class="size-5" />
        </NuxtLink>
      </Button>
      <h1 class="text-2xl font-extrabold">{{ $t('settings.dataExport.title') }}</h1>
    </header>
    <Card>
      <CardContent class="pt-6">
        <SettingsDataExportCard />
      </CardContent>
    </Card>
  </div>
</template>
