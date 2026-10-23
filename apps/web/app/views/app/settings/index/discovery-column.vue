<script setup lang="ts">
import { ROUTES } from '~/core/navigation/routes';
import type { useDiscoverySettings } from '~/features/profile/composables/use-discovery-settings';
import type { useProfilePause } from '~/features/profile/composables/use-profile-pause';
import { NuxtLink } from '#components';
import ProfileDiscoverySettingsForm from '~/features/profile/components/discovery-settings-form.vue';
import ProfilePauseSwitch from '~/features/profile/components/pause-switch.vue';
import { Button } from '~/shared/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '~/shared/ui/card';
import { Skeleton } from '~/shared/ui/skeleton';

/** Settings, left column: discovery, pause and links to plan, invite, safety and data export. */
defineProps<{
  discovery: ReturnType<typeof useDiscoverySettings>;
  pause: ReturnType<typeof useProfilePause>;
}>();
</script>

<template>
  <div class="flex flex-col gap-6">
    <Card>
      <CardHeader>
        <CardTitle>{{ $t('profile.discoverySettings.title') }}</CardTitle>
        <CardDescription>{{ $t('profile.discoverySettings.subtitle') }}</CardDescription>
      </CardHeader>
      <CardContent>
        <ProfileDiscoverySettingsForm v-if="discovery.settings.value" :state="discovery" />
        <Skeleton v-else class="h-48 w-full" />
      </CardContent>
    </Card>

    <Card>
      <CardHeader>
        <CardTitle>{{ $t('profile.pause.title') }}</CardTitle>
      </CardHeader>
      <CardContent>
        <ProfilePauseSwitch :state="pause" />
      </CardContent>
    </Card>

    <Card>
      <CardHeader>
        <CardTitle>{{ $t('subscriptions.title') }}</CardTitle>
      </CardHeader>
      <CardContent>
        <Button variant="outline" class="rounded-full" as-child>
          <NuxtLink :to="ROUTES.app.settingsSubscription">{{ $t('subscriptions.viewPlan') }}</NuxtLink>
        </Button>
      </CardContent>
    </Card>

    <Card>
      <CardHeader>
        <CardTitle>{{ $t('subscriptions.invite.title') }}</CardTitle>
        <CardDescription>{{ $t('subscriptions.invite.hint', { days: 7 }) }}</CardDescription>
      </CardHeader>
      <CardContent>
        <Button variant="outline" class="rounded-full" as-child>
          <NuxtLink :to="ROUTES.app.invite">{{ $t('subscriptions.invite.open') }}</NuxtLink>
        </Button>
      </CardContent>
    </Card>

    <Card>
      <CardHeader>
        <CardTitle>{{ $t('safety.center.title') }}</CardTitle>
        <CardDescription>{{ $t('safety.center.settingsHint') }}</CardDescription>
      </CardHeader>
      <CardContent>
        <Button variant="outline" class="rounded-full" as-child>
          <NuxtLink :to="ROUTES.app.safety">{{ $t('safety.center.open') }}</NuxtLink>
        </Button>
      </CardContent>
    </Card>

    <Card>
      <CardHeader>
        <CardTitle>{{ $t('settings.dataExport.title') }}</CardTitle>
        <CardDescription>{{ $t('settings.dataExport.hint') }}</CardDescription>
      </CardHeader>
      <CardContent>
        <Button variant="outline" class="rounded-full" as-child>
          <NuxtLink :to="ROUTES.app.settingsData">{{ $t('settings.dataExport.open') }}</NuxtLink>
        </Button>
      </CardContent>
    </Card>
  </div>
</template>
