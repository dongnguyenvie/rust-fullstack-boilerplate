<script setup lang="ts">
import { ArrowLeft, ImageOff } from 'lucide-vue-next';
import { ROUTES } from '~/core/navigation/routes';
import { ModerationActionType, PhotoModerationStatus } from '~/graphql';
import { useAuditActionLabel } from '~/features/admin-audit/composables/use-audit-action-label';
import { useAdminErrorMessage } from '~/features/admin/composables/use-admin-error-message';
import { useAdminFormat } from '~/features/admin/composables/use-admin-format';
import { ACTION_PERMISSION, availableActions } from '~/features/admin/admin-moderation';
import { useAdminPermissions } from '~/features/admin/composables/use-admin-permissions';
import { useAdminUser } from '~/features/admin-users/composables/use-admin-user';

/** User detail (admin.md Screens, ADM-17, ADM-19): account, photos, reports, moderation history, sessions; sanction actions. */
definePageMeta({ layout: 'admin' });

const route = useRoute();
const { t } = useI18n();
const { can } = useAdminPermissions();
const errorMessage = useAdminErrorMessage();
const { formatDate, formatDateTime, formatEnum, formatLanguage } = useAdminFormat();
const actionLabel = useAuditActionLabel();

const id = computed(() => String(route.params.id));
const { user, loading, failure, refresh } = useAdminUser(id);

useHead({ title: () => user.value?.profile.firstName ?? t('admin.detail.title') });

const actions = computed(() =>
  user.value
    ? availableActions(user.value.account.status).filter((action) => can(ACTION_PERMISSION[action]))
    : [],
);
const dialogOpen = ref(false);
const dialogAction = ref<ModerationActionType | null>(null);
function startAction(action: ModerationActionType) {
  dialogAction.value = action;
  dialogOpen.value = true;
}

const openFlags = computed(() => user.value?.flags.filter((flag) => !flag.resolvedAt) ?? []);

/** ScreeningLabel (MOD-29) as stored; anything else is shown raw. */
function screeningLabels(labels: unknown): string[] {
  if (!Array.isArray(labels)) return [];
  return labels.map((label) =>
    label && typeof label === 'object' && 'name' in label
      ? `${String(label.name)} ${Math.round(Number((label as { confidence?: number }).confidence ?? 0))}%`
      : JSON.stringify(label),
  );
}

function reasonLabels(reasons: string[]) {
  return reasons.map((reason) => t(`safety.reasons.${reason}`)).join(', ');
}
</script>

<template>
  <section class="w-full space-y-4">
    <NuxtLink
      :to="ROUTES.admin.users"
      class="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
    >
      <ArrowLeft class="size-4" /> {{ $t('admin.detail.back') }}
    </NuxtLink>

    <SharedSpinner v-if="loading" pane />
    <Alert v-else-if="failure && !user" variant="destructive">
      <AlertDescription>{{ errorMessage(failure) }}</AlertDescription>
    </Alert>

    <template v-else-if="user">
      <header class="flex flex-wrap items-start justify-between gap-4">
        <div class="space-y-2">
          <h1 class="text-2xl font-extrabold">
            {{ user.profile.firstName ?? $t('admin.detail.noName')
            }}<span v-if="user.profile.age" class="font-normal text-muted-foreground"
              >, {{ user.profile.age }}</span
            >
          </h1>
          <div class="flex flex-wrap items-center gap-2">
            <AdminUsersMemberStatusBadge :status="user.account.status" />
            <Badge v-if="user.onBanList" variant="soft" tone="danger">{{
              $t('admin.detail.onBanList')
            }}</Badge>
            <Badge v-for="flag in openFlags" :key="flag.id" variant="soft" tone="warning">
              {{
                $t('admin.detail.flag', {
                  type: $t(`admin.queues.flagTypes.${flag.type}`),
                  priority: flag.priority,
                })
              }}
            </Badge>
            <span v-if="user.account.suspendedUntil" class="text-sm text-muted-foreground">
              {{ $t('admin.detail.suspendedUntil', { date: formatDateTime(user.account.suspendedUntil) }) }}
            </span>
          </div>
          <p class="font-mono text-xs text-muted-foreground">{{ user.id }}</p>
        </div>
        <div class="flex flex-wrap gap-2">
          <Button
            v-for="action in actions"
            :key="action"
            :variant="
              action === ModerationActionType.RESTORE
                ? 'default'
                : action === ModerationActionType.BAN || action === ModerationActionType.SUSPEND
                  ? 'destructive'
                  : 'outline'
            "
            size="sm"
            @click="startAction(action)"
          >
            {{ $t(`admin.actions.${action.toLowerCase()}.button`) }}
          </Button>
        </div>
      </header>

      <Tabs default-value="profile" class="w-full">
        <TabsList>
          <TabsTrigger value="profile">{{ $t('admin.detail.tabs.profile') }}</TabsTrigger>
          <TabsTrigger value="photos"
            >{{ $t('admin.detail.tabs.photos') }} ({{ user.photos.length }})</TabsTrigger
          >
          <TabsTrigger value="reports">
            {{ $t('admin.detail.tabs.reports') }} ({{
              user.reportsReceived.length + user.reportsMade.length
            }})
          </TabsTrigger>
          <TabsTrigger value="moderation">{{ $t('admin.detail.tabs.moderation') }}</TabsTrigger>
          <TabsTrigger value="sessions"
            >{{ $t('admin.detail.tabs.sessions') }} ({{ user.sessions.length }})</TabsTrigger
          >
        </TabsList>

        <TabsContent value="profile" class="grid gap-4 lg:grid-cols-2">
          <Card>
            <CardHeader
              ><CardTitle class="text-base">{{ $t('admin.detail.account') }}</CardTitle></CardHeader
            >
            <CardContent>
              <dl class="grid grid-cols-[10rem_1fr] gap-x-4 gap-y-2 text-sm">
                <dt class="text-muted-foreground">{{ $t('admin.detail.email') }}</dt>
                <dd>{{ user.account.email ?? $t('admin.detail.hidden') }}</dd>
                <dt class="text-muted-foreground">{{ $t('admin.detail.signInMethods') }}</dt>
                <dd>
                  {{
                    user.account.signInMethods
                      .map((method) => formatEnum('settings.methods.providers', method.provider))
                      .join(', ') || '—'
                  }}
                </dd>
                <dt class="text-muted-foreground">{{ $t('admin.detail.joined') }}</dt>
                <dd>{{ formatDateTime(user.account.createdAt) }}</dd>
                <dt class="text-muted-foreground">{{ $t('admin.detail.lastActive') }}</dt>
                <dd>{{ formatDateTime(user.account.lastActiveAt) }}</dd>
                <template v-if="user.account.deletedAt">
                  <dt class="text-muted-foreground">{{ $t('admin.detail.deletedAt') }}</dt>
                  <dd>
                    {{ formatDateTime(user.account.deletedAt) }} ·
                    {{ $t('admin.detail.purgeAfter', { date: formatDate(user.account.purgeAfter) }) }}
                  </dd>
                </template>
                <dt class="text-muted-foreground">{{ $t('admin.detail.subscription') }}</dt>
                <dd>
                  {{ formatEnum('admin.tier', user.subscription.tier) }}
                  <span v-if="user.subscription.expiresAt" class="text-muted-foreground">
                    · {{ $t('admin.detail.expires', { date: formatDate(user.subscription.expiresAt) }) }}
                  </span>
                </dd>
              </dl>
            </CardContent>
          </Card>

          <Card>
            <CardHeader
              ><CardTitle class="text-base">{{ $t('admin.detail.profile') }}</CardTitle></CardHeader
            >
            <CardContent>
              <dl class="grid grid-cols-[10rem_1fr] gap-x-4 gap-y-2 text-sm">
                <dt class="text-muted-foreground">{{ $t('admin.detail.birthday') }}</dt>
                <dd>{{ formatDate(user.profile.birthday) }}</dd>
                <dt class="text-muted-foreground">{{ $t('admin.detail.gender') }}</dt>
                <dd>{{ formatEnum('onboarding.genders', user.profile.gender) }}</dd>
                <dt class="text-muted-foreground">{{ $t('admin.detail.locale') }}</dt>
                <dd>{{ formatLanguage(user.profile.locale) }}</dd>
                <dt class="text-muted-foreground">{{ $t('admin.detail.jobTitle') }}</dt>
                <dd>{{ user.profile.jobTitle ?? '—' }}</dd>
                <dt class="text-muted-foreground">{{ $t('admin.detail.interests') }}</dt>
                <dd>{{ user.profile.interests.join(', ') || '—' }}</dd>
                <dt class="text-muted-foreground">{{ $t('admin.detail.bio') }}</dt>
                <dd class="whitespace-pre-line">{{ user.profile.bio || '—' }}</dd>
              </dl>
            </CardContent>
          </Card>

          <Card class="lg:col-span-2">
            <CardHeader
              ><CardTitle class="text-base">{{ $t('admin.detail.activity') }}</CardTitle></CardHeader
            >
            <CardContent>
              <dl class="grid grid-cols-2 gap-4 text-sm sm:grid-cols-4">
                <div v-for="(value, key) in user.counts" :key="key" class="rounded-md border p-3">
                  <dt class="text-muted-foreground">{{ $t(`admin.detail.counts.${key}`) }}</dt>
                  <dd class="text-xl font-semibold tabular-nums">{{ value }}</dd>
                </div>
              </dl>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="photos">
          <Card class="py-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>#</TableHead>
                  <TableHead>{{ $t('admin.detail.photos.image') }}</TableHead>
                  <TableHead>{{ $t('admin.detail.photos.status') }}</TableHead>
                  <TableHead>{{ $t('admin.detail.photos.screening') }}</TableHead>
                  <TableHead>{{ $t('admin.detail.photos.labels') }}</TableHead>
                  <TableHead>{{ $t('admin.detail.photos.uploaded') }}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                <TableRow v-if="user.photos.length === 0">
                  <TableCell colspan="6" class="text-center text-muted-foreground">{{
                    $t('admin.detail.none')
                  }}</TableCell>
                </TableRow>
                <TableRow
                  v-for="photo in user.photos"
                  :key="photo.id"
                  :class="{ 'opacity-50': photo.deletedAt }"
                >
                  <TableCell>{{ photo.position + 1 }}</TableCell>
                  <TableCell>
                    <a v-if="photo.url" :href="photo.url" target="_blank" rel="noopener noreferrer">
                      <img
                        :src="photo.url"
                        alt=""
                        class="h-20 w-16 rounded-md border object-cover"
                        loading="lazy"
                      />
                    </a>
                    <div
                      v-else
                      class="flex h-20 w-16 items-center justify-center rounded-md border bg-muted text-muted-foreground"
                    >
                      <ImageOff class="size-4" />
                    </div>
                  </TableCell>
                  <TableCell>
                    <Badge
                      variant="soft"
                      :tone="
                        photo.moderationStatus === PhotoModerationStatus.REJECTED
                          ? 'danger'
                          : photo.moderationStatus === PhotoModerationStatus.APPROVED
                            ? 'success'
                            : 'warning'
                      "
                      >{{ formatEnum('admin.enums.photoStatus', photo.moderationStatus) }}</Badge
                    >
                    <p v-if="photo.rejectionReason" class="mt-1 text-xs text-muted-foreground">
                      {{ photo.rejectionReason }}
                    </p>
                    <p v-if="photo.deletedAt" class="mt-1 text-xs text-muted-foreground">
                      {{ $t('admin.detail.photos.deleted') }}
                    </p>
                  </TableCell>
                  <TableCell>{{
                    formatEnum('admin.enums.screeningStatus', photo.screeningStatus)
                  }}</TableCell>
                  <TableCell>
                    <div class="flex flex-wrap gap-1">
                      <Badge
                        v-for="label in screeningLabels(photo.screeningLabels)"
                        :key="label"
                        variant="secondary"
                        >{{ label }}</Badge
                      >
                      <span
                        v-if="screeningLabels(photo.screeningLabels).length === 0"
                        class="text-muted-foreground"
                        >—</span
                      >
                    </div>
                  </TableCell>
                  <TableCell>{{ formatDateTime(photo.createdAt) }}</TableCell>
                </TableRow>
              </TableBody>
            </Table>
          </Card>
        </TabsContent>

        <TabsContent value="reports" class="space-y-4">
          <Card v-for="side in ['reportsReceived', 'reportsMade'] as const" :key="side" class="gap-0 py-0">
            <CardHeader class="py-4"
              ><CardTitle class="text-base">{{ $t(`admin.detail.${side}`) }}</CardTitle></CardHeader
            >
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{{ $t('admin.detail.reports.reasons') }}</TableHead>
                  <TableHead>{{
                    $t(
                      side === 'reportsReceived'
                        ? 'admin.detail.reports.reporter'
                        : 'admin.detail.reports.target',
                    )
                  }}</TableHead>
                  <TableHead>{{ $t('admin.detail.reports.status') }}</TableHead>
                  <TableHead>{{ $t('admin.detail.reports.created') }}</TableHead>
                  <TableHead>{{ $t('admin.detail.reports.resolved') }}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                <TableRow v-if="user[side].length === 0">
                  <TableCell colspan="5" class="text-center text-muted-foreground">{{
                    $t('admin.detail.none')
                  }}</TableCell>
                </TableRow>
                <TableRow v-for="report in user[side]" :key="report.id">
                  <TableCell>{{ reasonLabels(report.reasons) }}</TableCell>
                  <TableCell>
                    <NuxtLink
                      :to="ROUTES.admin.userDetail(report.otherUserId)"
                      class="underline-offset-2 hover:underline"
                    >
                      {{ report.otherFirstName ?? $t('admin.detail.noName') }}
                    </NuxtLink>
                  </TableCell>
                  <TableCell>
                    {{ formatEnum('admin.queues.reportStatus', report.status)
                    }}<span v-if="report.resolution" class="text-muted-foreground">
                      · {{ formatEnum('admin.enums.reportResolution', report.resolution) }}</span
                    >
                  </TableCell>
                  <TableCell>{{ formatDateTime(report.createdAt) }}</TableCell>
                  <TableCell>{{ formatDateTime(report.resolvedAt) }}</TableCell>
                </TableRow>
              </TableBody>
            </Table>
          </Card>
        </TabsContent>

        <TabsContent value="moderation" class="space-y-4">
          <Card class="gap-0 py-0">
            <CardHeader class="py-4"
              ><CardTitle class="text-base">{{ $t('admin.detail.sanctions') }}</CardTitle></CardHeader
            >
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{{ $t('admin.detail.sanction.type') }}</TableHead>
                  <TableHead>{{ $t('admin.detail.sanction.reason') }}</TableHead>
                  <TableHead>{{ $t('admin.detail.sanction.note') }}</TableHead>
                  <TableHead>{{ $t('admin.detail.sanction.expires') }}</TableHead>
                  <TableHead>{{ $t('admin.detail.sanction.created') }}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                <TableRow v-if="user.sanctions.length === 0">
                  <TableCell colspan="5" class="text-center text-muted-foreground">{{
                    $t('admin.detail.none')
                  }}</TableCell>
                </TableRow>
                <TableRow v-for="sanction in user.sanctions" :key="sanction.id">
                  <TableCell
                    ><Badge variant="outline">{{
                      formatEnum('admin.enums.sanctionType', sanction.type)
                    }}</Badge></TableCell
                  >
                  <TableCell>{{ formatEnum('admin.reasons', sanction.reason) }}</TableCell>
                  <TableCell class="max-w-md whitespace-pre-line">{{ sanction.note }}</TableCell>
                  <TableCell>{{ formatDateTime(sanction.expiresAt) }}</TableCell>
                  <TableCell>{{ formatDateTime(sanction.createdAt) }}</TableCell>
                </TableRow>
              </TableBody>
            </Table>
          </Card>

          <Card class="gap-0">
            <CardHeader class="pb-4"
              ><CardTitle class="text-base">{{ $t('admin.detail.history') }}</CardTitle></CardHeader
            >
            <CardContent class="space-y-2">
              <p v-if="user.moderationHistory.length === 0" class="text-sm text-muted-foreground">
                {{ $t('admin.detail.none') }}
              </p>
              <details
                v-for="event in user.moderationHistory"
                :key="event.id"
                class="rounded-md border px-3 py-2"
              >
                <summary class="flex cursor-pointer flex-wrap items-center gap-x-3 gap-y-1 text-sm">
                  <Badge variant="secondary">{{ actionLabel(event.action) }}</Badge>
                  <span>{{ event.actorEmail ?? event.actorId ?? $t('admin.audit.system') }}</span>
                  <span class="ml-auto text-muted-foreground">{{ formatDateTime(event.createdAt) }}</span>
                </summary>
                <div class="pt-3"><AdminJsonDiff :before="event.before" :after="event.after" /></div>
              </details>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="sessions">
          <Card class="py-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{{ $t('admin.detail.session.device') }}</TableHead>
                  <TableHead>{{ $t('admin.detail.session.platform') }}</TableHead>
                  <TableHead>{{ $t('admin.detail.session.ip') }}</TableHead>
                  <TableHead>{{ $t('admin.detail.session.lastUsed') }}</TableHead>
                  <TableHead>{{ $t('admin.detail.session.created') }}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                <TableRow v-if="user.sessions.length === 0">
                  <TableCell colspan="5" class="text-center text-muted-foreground">{{
                    $t('admin.detail.none')
                  }}</TableCell>
                </TableRow>
                <TableRow v-for="session in user.sessions" :key="session.id">
                  <TableCell>{{ session.deviceName ?? '—' }}</TableCell>
                  <TableCell
                    >{{ formatEnum('admin.metrics.platforms', session.platform)
                    }}<span v-if="session.appVersion" class="text-muted-foreground">
                      · {{ session.appVersion }}</span
                    ></TableCell
                  >
                  <TableCell class="font-mono text-xs">{{ session.ip ?? '—' }}</TableCell>
                  <TableCell>{{ formatDateTime(session.lastUsedAt) }}</TableCell>
                  <TableCell>{{ formatDateTime(session.createdAt) }}</TableCell>
                </TableRow>
              </TableBody>
            </Table>
          </Card>
        </TabsContent>
      </Tabs>

      <AdminUsersActionDialog
        v-model:open="dialogOpen"
        :user-id="user.id"
        :action="dialogAction"
        @done="refresh"
      />
    </template>
  </section>
</template>
