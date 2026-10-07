import { ChevronLeft, ChevronRight, CircleCheckBig, X } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Modal, Pressable, ScrollView, TextInput, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { KeyboardAvoidingView } from 'react-native-keyboard-controller';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { openLegal } from '@/features/legal';
import type { ReportReason } from '@/graphql/graphql';

import { errorMessage } from '@/lib/graphql';
import { DETAILS_MAX, REPORT_REASONS } from './reasons';
import { useReportUser, type SafetyTarget } from './use-safety';

const BRAND = '#7444C0';
const MUTED = '#757E90';

type Step = 'reason' | 'details' | 'done';

/**
 * The report flow (SAF-9..14): reason → optional note (required for "Something else")
 * → "Thanks, we'll review this", which also says the member is blocked (SAF-10).
 * `onClose` without a report; `onReported` once the confirmation is closed.
 */
export function ReportSheet({
  target,
  onClose,
  onReported,
}: {
  target: SafetyTarget | null;
  onClose: () => void;
  onReported: (target: SafetyTarget) => void;
}) {
  const { t } = useTranslation();
  const { report, fetching } = useReportUser();
  const [step, setStep] = useState<Step>('reason');
  const [reason, setReason] = useState<ReportReason | null>(null);
  const [details, setDetails] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!target) return;
    setStep('reason');
    setReason(null);
    setDetails('');
    setError(null);
  }, [target?.userId]);

  const name = target?.name ?? '';
  const needsNote = reason === 'OTHER' && !details.trim();

  function close() {
    if (fetching) return;
    if (step === 'done' && target) onReported(target);
    else onClose();
  }

  async function submit() {
    if (!target || !reason || needsNote) return;
    setError(null);
    const result = await report(target, reason, details);
    if (!result.ok) return setError(errorMessage(t, 'safety', result.error));
    setStep('done');
  }

  let body;
  if (step === 'reason') {
    body = (
      <ScrollView contentContainerClassName="px-5 pb-10">
        <Text className="mb-1 text-2xl font-bold">{t('safety.report.title', { name })}</Text>
        <Text className="mb-4 text-muted-foreground">{t('safety.report.reasonPrompt')}</Text>
        {REPORT_REASONS.map((key) => (
          <Pressable
            key={key}
            className="min-h-14 flex-row items-center gap-3 border-b border-border py-3 active:opacity-70"
            onPress={() => {
              setReason(key);
              setError(null);
              setStep('details');
            }}
            role="button"
          >
            <Text className="flex-1 text-base">{t(`safety.reasons.${key}`)}</Text>
            <ChevronRight size={18} color={MUTED} />
          </Pressable>
        ))}
        <Pressable
          className="mt-6 items-center py-2 active:opacity-70"
          onPress={() => {
            // APP-12: the in-app page opens on the app stack, behind this sheet, so the sheet closes first.
            close();
            openLegal('community-guidelines');
          }}
          role="link"
        >
          <Text className="text-sm text-brand underline">{t('safety.guidelines')}</Text>
        </Pressable>
      </ScrollView>
    );
  } else if (step === 'details') {
    body = (
      <KeyboardAvoidingView behavior="padding" className="flex-1">
        <ScrollView contentContainerClassName="gap-4 px-5 pb-10" keyboardShouldPersistTaps="handled">
          <Text className="text-2xl font-bold">{reason ? t(`safety.reasons.${reason}`) : ''}</Text>
          <Text className="text-muted-foreground">{t(reason === 'OTHER' ? 'safety.report.detailsRequired' : 'safety.report.detailsPrompt')}</Text>
          <TextInput
            className="min-h-32 rounded-lg border border-input bg-background p-4 text-base text-foreground"
            placeholderClassName="text-muted-foreground"
            placeholder={t('safety.report.detailsPlaceholder')}
            value={details}
            onChangeText={setDetails}
            maxLength={DETAILS_MAX}
            multiline
            textAlignVertical="top"
            aria-label={t('safety.report.detailsPlaceholder')}
          />
          <Text className="self-end text-xs text-muted-foreground">
            {details.length}/{DETAILS_MAX}
          </Text>
          <Text className="text-sm text-muted-foreground">{t('safety.report.alsoBlocks', { name })}</Text>
          {error ? <Text className="text-sm text-destructive">{error}</Text> : null}
          <Button onPress={() => void submit()} disabled={fetching || needsNote}>
            {fetching ? <ActivityIndicator color="#FFFFFF" /> : <Text>{t('safety.report.submit')}</Text>}
          </Button>
        </ScrollView>
      </KeyboardAvoidingView>
    );
  } else {
    body = (
      <View className="flex-1 items-center justify-center gap-4 px-8">
        <CircleCheckBig size={56} color={BRAND} />
        <Text className="text-center text-2xl font-bold">{t('safety.report.doneTitle')}</Text>
        <Text className="text-center text-muted-foreground">{t('safety.report.doneBody', { name })}</Text>
        <Button className="mt-4 self-stretch" onPress={close}>
          <Text>{t('safety.report.done')}</Text>
        </Button>
      </View>
    );
  }

  return (
    <Modal visible={target !== null} animationType="slide" presentationStyle="pageSheet" onRequestClose={close}>
      <SafeAreaView className="flex-1 bg-background" edges={['bottom']}>
        <View className="h-14 flex-row items-center justify-between px-3">
          {step === 'details' ? (
            <Pressable className="size-10 items-center justify-center" onPress={() => setStep('reason')} hitSlop={8} aria-label={t('safety.back')} disabled={fetching}>
              <ChevronLeft size={26} color={BRAND} />
            </Pressable>
          ) : (
            <View className="size-10" />
          )}
          {step !== 'done' ? (
            <Pressable className="size-10 items-center justify-center" onPress={close} hitSlop={8} aria-label={t('safety.close')} disabled={fetching}>
              <X size={22} color="#363636" />
            </Pressable>
          ) : null}
        </View>
        {body}
      </SafeAreaView>
    </Modal>
  );
}
