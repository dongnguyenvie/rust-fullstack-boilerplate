import { ChevronRight } from 'lucide-react-native';
import { Pressable, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useQuery } from 'urql';
import { Text } from '@/components/ui/text';
import { useThemeColors } from '@/lib/use-theme-colors';
import { openLegal, type LegalDocument } from './documents';
import { formatDate } from '@/lib/format-date';
import { LegalDocumentVersionsDocument } from '@/graphql';

const ROWS: { document: LegalDocument; type: 'TERMS' | 'PRIVACY' }[] = [
  { document: 'terms', type: 'TERMS' },
  { document: 'privacy', type: 'PRIVACY' },
];

/** APP-11 re-consent: what changed, as the new Terms / Privacy versions with their dates, each one tap away. */
export function ConsentChanges() {
  const colors = useThemeColors();
  const { t } = useTranslation();
  const [{ data }] = useQuery({ query: LegalDocumentVersionsDocument, requestPolicy: 'network-only' });

  return (
    <View className="rounded-lg border border-border bg-card px-4 py-1">
      {ROWS.map(({ document, type }) => {
        const current = data?.legalDocumentVersions.versions.find((v) => v.type === type);
        const detail = current?.version
          ? current.publishedAt
            ? t('legal.changes.versionDate', { version: current.version, date: formatDate(current.publishedAt) })
            : t('legal.changes.version', { version: current.version })
          : null;
        return (
          <Pressable key={document} className="min-h-14 flex-row items-center gap-3 py-2 active:opacity-70" role="link" onPress={() => openLegal(document)}>
            <View className="flex-1 gap-0.5">
              <Text className="font-semibold">{t(`legal.titles.${document}`)}</Text>
              {detail ? <Text className="text-xs text-muted-foreground">{detail}</Text> : null}
            </View>
            <Text className="text-sm font-semibold text-primary">{t('legal.changes.read')}</Text>
            <ChevronRight size={18} color={colors.primary} />
          </Pressable>
        );
      })}
    </View>
  );
}
