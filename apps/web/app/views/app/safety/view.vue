<script setup lang="ts">
import { useReportableContacts } from '~/features/safety/composables/use-reportable-contacts';
import { useSafety } from '~/features/safety/composables/use-safety';
import { ArrowLeft, BookOpen, LifeBuoy, ShieldCheck } from 'lucide-vue-next';
import { ROUTES } from '~/core/navigation/routes';
import { ReportContext } from '~/graphql';
import { useHead, useI18n } from '#imports';
import { NuxtLink } from '#components';
import SharedLoadError from '~/shared/components/load-error.vue';
import { useFormat } from '~/shared/composables/use-format';
import { Avatar, AvatarFallback, AvatarImage } from '~/shared/ui/avatar';
import { Button } from '~/shared/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '~/shared/ui/card';
import { Skeleton } from '~/shared/ui/skeleton';

/**
 * Safety center (WEB-70): report someone the member was matched with in the
 * last 180 days, whoever ended it (SAF-13); Report is the only action. Links
 * to the Community Guidelines and support.
 */
const { t } = useI18n();
useHead({ title: () => t('safety.center.title') });

const safety = useSafety();
const { contacts, loading, error, refresh } = useReportableContacts();

const { date: formatDate } = useFormat();

function report(contact: (typeof contacts.value)[number]) {
  safety.openReport({
    userId: contact.userId,
    name: contact.firstName ?? null,
    context: ReportContext.PAST_CONTACT,
  });
}
</script>

<template>
  <section class="flex flex-col gap-6 px-4 py-6 sm:px-6 md:py-8">
    <header class="flex items-center gap-3">
      <Button variant="ghost" size="icon" as-child>
        <NuxtLink :to="ROUTES.app.settings" :aria-label="$t('settings.title')">
          <ArrowLeft class="size-5" />
        </NuxtLink>
      </Button>
      <h1 class="text-2xl font-extrabold">{{ $t('safety.center.title') }}</h1>
    </header>

    <Card>
      <CardHeader>
        <CardTitle>{{ $t('safety.center.pastTitle') }}</CardTitle>
        <CardDescription>{{ $t('safety.center.pastBody') }}</CardDescription>
      </CardHeader>
      <CardContent>
        <div v-if="loading" class="flex flex-col gap-3">
          <Skeleton v-for="n in 3" :key="n" class="h-14 w-full rounded-xl" />
        </div>
        <SharedLoadError v-else-if="error" @retry="refresh" />
        <p v-else-if="!contacts.length" class="text-sm text-muted-foreground">
          {{ $t('safety.center.empty') }}
        </p>
        <ul v-else class="flex flex-col divide-y divide-border">
          <li v-for="contact in contacts" :key="contact.matchId" class="flex items-center gap-3 py-3">
            <Avatar class="size-12 shrink-0">
              <AvatarImage v-if="contact.photo" :src="contact.photo.url" :alt="contact.firstName ?? ''" />
              <AvatarFallback>{{ (contact.firstName ?? $t('safety.someone'))[0] }}</AvatarFallback>
            </Avatar>
            <div class="min-w-0 flex-1">
              <p class="truncate font-semibold">{{ contact.firstName ?? $t('safety.someone') }}</p>
              <p class="truncate text-xs text-muted-foreground">
                {{
                  $t('safety.center.dates', {
                    matched: formatDate(contact.matchedAt),
                    ended: formatDate(contact.endedAt),
                  })
                }}
              </p>
            </div>
            <Button
              variant="outline"
              size="sm"
              class="rounded-full text-destructive hover:text-destructive"
              @click="report(contact)"
            >
              {{ $t('safety.center.report') }}
            </Button>
          </li>
        </ul>
      </CardContent>
    </Card>

    <Card>
      <CardHeader>
        <CardTitle class="flex items-center gap-2"
          ><ShieldCheck class="size-5" />{{ $t('safety.center.helpTitle') }}</CardTitle
        >
        <CardDescription>{{ $t('safety.center.helpBody') }}</CardDescription>
      </CardHeader>
      <CardContent class="flex flex-col gap-2 sm:flex-row">
        <Button variant="outline" class="rounded-full" as-child>
          <NuxtLink :to="ROUTES.public.communityGuidelines" target="_blank">
            <BookOpen class="size-4" />
            {{ $t('safety.center.guidelines') }}
          </NuxtLink>
        </Button>
        <Button variant="outline" class="rounded-full" as-child>
          <NuxtLink :to="ROUTES.public.support" target="_blank">
            <LifeBuoy class="size-4" />
            {{ $t('safety.center.support') }}
          </NuxtLink>
        </Button>
      </CardContent>
    </Card>
  </section>
</template>
