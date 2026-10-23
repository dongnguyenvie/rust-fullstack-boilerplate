<script setup lang="ts">
import { EntitlementStatus, SubscriptionStore, EntitlementSource, SubscriptionTier } from '~/graphql';
import { useErrorMessage } from '~/core/graphql/composables/use-error-message';
import { useMySubscription } from '../composables/use-my-subscription';
import { useRedeemPromo } from '../composables/use-redeem-promo';
import { computed, ref } from 'vue';
import { useI18n } from '#imports';
import SubscriptionsUpsellPanel from '~/features/subscriptions/components/upsell-panel.vue';
import SharedFormError from '~/shared/components/form-error.vue';
import SharedLoadError from '~/shared/components/load-error.vue';
import { useFormat } from '~/shared/composables/use-format';
import { Button } from '~/shared/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '~/shared/ui/card';
import { Input } from '~/shared/ui/input';
import { Skeleton } from '~/shared/ui/skeleton';

/** Settings → Subscription (SUB web section): status only, nothing to buy. */
const { t } = useI18n();
const fmt = useFormat();
const errorMessage = useErrorMessage('subscriptions.promo');
const { subscription, balances, loadFailure, refresh } = useMySubscription();

const promo = useRedeemPromo();
const promoCode = ref('');
const promoDone = ref(false);
const redeeming = ref(false);
async function onRedeem() {
  if (!promoCode.value.trim() || redeeming.value) return;
  redeeming.value = true;
  promoDone.value = !(await promo.run(promoCode.value));
  redeeming.value = false;
  if (promoDone.value) {
    promoCode.value = '';
    await refresh();
  }
}
const promoError = computed(() => errorMessage(promo.failure.value));
/** SUB-26, SUB-30: what the plan came from, shown instead of the store. */
const origin = computed(() => {
  const s = subscription.value;
  if (!s) return null;
  if (s.source === EntitlementSource.PROMO) return 'promo';
  if (s.source === EntitlementSource.REFERRAL) return 'referral';
  return s.isTrial ? 'trial' : null;
});

const paid = computed(() => !!subscription.value && subscription.value.plan !== SubscriptionTier.FREE);
const planName = computed(() => t(`subscriptions.plan.${subscription.value?.plan ?? 'FREE'}`));
const storeName = computed(() =>
  subscription.value?.store === SubscriptionStore.PLAY_STORE
    ? t('subscriptions.store.PLAY_STORE')
    : t('subscriptions.store.APP_STORE'),
);
const date = computed(() => fmt.date(subscription.value?.expiresAt, 'long'));
const status = computed(() => {
  const s = subscription.value;
  if (!s || !s.status) return null;
  if (s.status === EntitlementStatus.GRACE) return 'grace';
  if (s.status === EntitlementStatus.ACTIVE) return s.willRenew ? 'active' : 'ending';
  return 'ended';
});
</script>

<template>
  <Card>
    <CardHeader>
      <CardTitle>{{ $t('subscriptions.title') }}</CardTitle>
    </CardHeader>
    <CardContent class="flex flex-col gap-4">
      <SharedLoadError v-if="loadFailure" @retry="refresh" />
      <Skeleton v-else-if="!subscription" class="h-24 w-full" />
      <template v-else>
        <dl class="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
          <dt class="text-muted-foreground">{{ $t('subscriptions.planLabel') }}</dt>
          <dd class="font-semibold">{{ planName }}</dd>
          <template v-if="paid && status">
            <dt class="text-muted-foreground">{{ $t('subscriptions.statusLabel') }}</dt>
            <dd>{{ $t(`subscriptions.status.${status}`) }}</dd>
          </template>
          <template v-if="paid && date">
            <dt class="text-muted-foreground">
              {{
                origin === 'trial'
                  ? $t('subscriptions.trialEndsOn')
                  : origin === 'promo'
                    ? $t('subscriptions.promoEndsOn')
                    : origin === 'referral'
                      ? $t('subscriptions.referralEndsOn')
                      : $t(subscription.willRenew ? 'subscriptions.renewsOn' : 'subscriptions.endsOn')
              }}
            </dt>
            <dd>{{ date }}</dd>
          </template>
          <template v-if="paid && subscription.store">
            <dt class="text-muted-foreground">{{ $t('subscriptions.boughtIn') }}</dt>
            <dd>{{ storeName }}</dd>
          </template>
        </dl>
        <section v-if="balances" class="rounded-lg bg-muted p-3 text-sm">
          <h3 class="mb-1 font-medium">{{ $t('subscriptions.packs.title') }}</h3>
          <dl class="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1">
            <dt class="text-muted-foreground">{{ $t('subscriptions.packs.superLikes') }}</dt>
            <dd class="font-semibold tabular-nums">{{ balances.superLikes }}</dd>
            <dt class="text-muted-foreground">{{ $t('subscriptions.packs.boosts') }}</dt>
            <dd class="font-semibold tabular-nums">{{ balances.boosts }}</dd>
          </dl>
          <p class="mt-2 text-muted-foreground">{{ $t('subscriptions.packs.inApp') }}</p>
        </section>
        <p v-if="status === 'grace'" class="rounded-lg bg-muted p-3 text-sm">
          {{ $t('subscriptions.graceNote') }}
        </p>
        <p v-if="paid && subscription.store" class="text-sm text-muted-foreground">
          {{
            $t(
              subscription.store === SubscriptionStore.PLAY_STORE
                ? 'subscriptions.manage.PLAY_STORE'
                : 'subscriptions.manage.APP_STORE',
            )
          }}
        </p>
        <template v-else>
          <p class="text-sm text-muted-foreground">{{ $t('subscriptions.freeNote') }}</p>
          <SubscriptionsUpsellPanel />
        </template>
        <form class="flex flex-col gap-2" @submit.prevent="onRedeem">
          <h3 class="text-sm font-medium">{{ $t('subscriptions.promo.title') }}</h3>
          <div class="flex items-center gap-2">
            <Input
              v-model="promoCode"
              :placeholder="$t('subscriptions.promo.placeholder')"
              maxlength="32"
              autocapitalize="characters"
              class="font-mono"
            />
            <Button
              type="submit"
              variant="outline"
              class="rounded-full"
              :disabled="redeeming || !promoCode.trim()"
            >
              {{ $t('subscriptions.promo.redeem') }}
            </Button>
          </div>
          <p v-if="promoDone" class="text-sm">{{ $t('subscriptions.promo.success') }}</p>
          <SharedFormError :message="promoError" />
        </form>
      </template>
    </CardContent>
  </Card>
</template>
