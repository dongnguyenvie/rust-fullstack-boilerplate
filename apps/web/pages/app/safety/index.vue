<script setup lang="ts">
import { ArrowLeft, BookOpen, LifeBuoy, ShieldCheck } from 'lucide-vue-next';
import { useQuery } from 'villus';
import { ROUTES } from '~/config/routes';
import { ReportContext, ReportableContactsDocument } from '~/graphql/graphql';

definePageMeta({ layout: 'app' });

/**
 * Safety center (WEB-70): report someone the member was matched with in the
 * last 180 days, whoever ended it (SAF-13); Report is the only action. Links
 * to the Community Guidelines and support.
 */
const { t, locale } = useI18n();
useHead({ title: () => `${t('safety.center.title')} · ${t('brand.name')}` });

const safety = useSafety();
const query = useQuery({ query: ReportableContactsDocument, cachePolicy: 'network-only' });
const contacts = computed(() =>
  (query.data.value?.reportableContacts ?? []).filter((contact) => !safety.blocked.value.includes(contact.userId)),
);

const dateFormat = computed(() => new Intl.DateTimeFormat(locale.value, { dateStyle: 'medium' }));
function formatDate(iso: string) {
  return dateFormat.value.format(new Date(iso));
}

function report(contact: (typeof contacts.value)[number]) {
  safety.openReport({ userId: contact.userId, name: contact.firstName ?? null, context: ReportContext.PAST_CONTACT });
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
        <div v-if="query.isFetching.value && !query.data.value" class="flex flex-col gap-3">
          <Skeleton v-for="n in 3" :key="n" class="h-14 w-full rounded-xl" />
        </div>
        <SharedLoadError v-else-if="query.error.value" @retry="query.execute" />
        <p v-else-if="!contacts.length" class="text-sm text-muted-foreground">{{ $t('safety.center.empty') }}</p>
        <ul v-else class="flex flex-col divide-y divide-border">
          <li v-for="contact in contacts" :key="contact.matchId" class="flex items-center gap-3 py-3">
            <Avatar class="size-12 shrink-0">
              <AvatarImage v-if="contact.photo" :src="contact.photo.url" :alt="contact.firstName ?? ''" />
              <AvatarFallback>{{ (contact.firstName ?? $t('safety.someone'))[0] }}</AvatarFallback>
            </Avatar>
            <div class="min-w-0 flex-1">
              <p class="truncate font-semibold">{{ contact.firstName ?? $t('safety.someone') }}</p>
              <p class="truncate text-xs text-muted-foreground">
                {{ $t('safety.center.dates', { matched: formatDate(contact.matchedAt), ended: formatDate(contact.endedAt) }) }}
              </p>
            </div>
            <Button variant="outline" size="sm" class="rounded-full text-destructive hover:text-destructive" @click="report(contact)">
              {{ $t('safety.center.report') }}
            </Button>
          </li>
        </ul>
      </CardContent>
    </Card>

    <Card>
      <CardHeader>
        <CardTitle class="flex items-center gap-2"><ShieldCheck class="size-5" />{{ $t('safety.center.helpTitle') }}</CardTitle>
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
