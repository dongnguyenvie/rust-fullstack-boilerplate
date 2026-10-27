import { Check } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { ActivityIndicator, FlatList, Linking, Pressable, ScrollView, View } from 'react-native';
import type { ExistingContact } from 'expo-contacts/legacy';
import { useTranslation } from 'react-i18next';
import { useDialog } from '@/shared/components/confirm-dialog';
import { Button } from '@/shared/ui/button';
import { Input } from '@/shared/ui/input';
import { Text } from '@/shared/ui/text';
import { useToast } from '@/shared/components/toast';
import { SettingsSection } from '@/features/settings';
import { errorMessage } from '@/core/graphql';
import { loadContacts, requestContactsAccess } from '../contacts';
import { useContactBlocks } from '../hooks/use-contact-blocks';
import { useSyncContactBlocks } from '../hooks/use-sync-contact-blocks';
import { reportError } from '@/core/observability';
import { useThemeColors } from '@/shared/theme/use-theme-colors';
import { formatDate } from '@/shared/utils/format-date';
import { COLORS } from '@/shared/theme/colors';

/** Settings → Safety → Block contacts (SAF-47..57): summary first, picker on demand. */
export function ContactsScreen() {
  const colors = useThemeColors();
  const { t } = useTranslation();
  const toast = useToast();
  const dialog = useDialog();
  const blocks = useContactBlocks();
  const { sync, removeAll, pending } = useSyncContactBlocks();
  const [contacts, setContacts] = useState<ExistingContact[] | null>(null);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(false);

  const info = blocks.summary;
  const visible = useMemo(() => {
    const needle = search.trim().toLowerCase();
    return (contacts ?? []).filter((c) => !needle || (c.name ?? '').toLowerCase().includes(needle));
  }, [contacts, search]);

  async function startPicking() {
    const access = await requestContactsAccess();
    if (access !== 'granted') {
      const choice = await dialog.choose({
        title: t('safety.contacts.deniedTitle'),
        body: t('safety.contacts.deniedBody'),
        actions: access === 'blocked' ? [{ value: 'settings', label: t('common.openSettings') }] : [],
      });
      if (choice === 'settings') void Linking.openSettings();
      return;
    }
    setLoading(true);
    try {
      setContacts(await loadContacts());
      setSelected(new Set());
      setSearch('');
    } catch (e) {
      reportError(e, 'safety.contacts');
      toast.show(t('errors.unknown'));
    } finally {
      setLoading(false);
    }
  }

  async function confirm() {
    const picked = (contacts ?? []).filter((c) => c.id && selected.has(c.id));
    const result = await sync(picked);
    if (!result.ok) {
      toast.show(errorMessage(t, 'safety', result.error));
      return;
    }
    setContacts(null);
    blocks.reload();
    toast.show(t(result.value.truncated ? 'safety.contacts.savedTruncated' : 'safety.contacts.saved'));
  }

  async function askRemoveAll() {
    const ok = await dialog.confirm({
      title: t('safety.contacts.removeTitle'),
      body: t('safety.contacts.removeBody'),
      confirmLabel: t('safety.contacts.removeAll'),
      destructive: true,
    });
    if (!ok) return;
    const result = await removeAll();
    if (!result.ok) toast.show(errorMessage(t, 'safety', result.error));
    else blocks.reload();
  }

  const toggle = (id: string) =>
    setSelected((held) => {
      const next = new Set(held);
      if (!next.delete(id)) next.add(id);
      return next;
    });

  if (contacts) {
    const allSelected = contacts.length > 0 && selected.size === contacts.length;
    return (
      <View className="flex-1 bg-background">
        <FlatList
          contentInsetAdjustmentBehavior="automatic"
          data={visible}
          keyExtractor={(c) => c.id ?? c.name ?? ''}
          contentContainerClassName="px-5 pb-6"
          keyboardShouldPersistTaps="handled"
          // In the list so the header inset applies to it too (iOS 26 translucent header).
          ListHeaderComponent={
            <View className="gap-3 pb-2 pt-5">
              <Input value={search} onChangeText={setSearch} placeholder={t('safety.contacts.search')} />
              <View className="flex-row items-center justify-between">
                <Text className="text-sm text-muted-foreground">
                  {t('safety.contacts.selected', { count: selected.size })}
                </Text>
                <Button
                  variant="ghost"
                  size="sm"
                  onPress={() =>
                    setSelected(
                      allSelected ? new Set() : new Set(contacts.flatMap((c) => (c.id ? [c.id] : []))),
                    )
                  }
                >
                  <Text>{t(allSelected ? 'safety.contacts.clearAll' : 'safety.contacts.selectAll')}</Text>
                </Button>
              </View>
            </View>
          }
          ListEmptyComponent={
            <Text className="py-6 text-center text-muted-foreground">{t('safety.contacts.noContacts')}</Text>
          }
          renderItem={({ item }) => {
            const on = !!item.id && selected.has(item.id);
            return (
              <Pressable
                className="flex-row items-center gap-3 py-3"
                onPress={() => item.id && toggle(item.id)}
              >
                <View
                  className={`h-6 w-6 items-center justify-center rounded-full border ${on ? 'border-primary bg-primary' : 'border-input'}`}
                >
                  {on ? <Check size={14} color={COLORS.white} /> : null}
                </View>
                <Text className="flex-1 text-base" numberOfLines={1}>
                  {item.name || t('safety.contacts.unnamed')}
                </Text>
              </Pressable>
            );
          }}
        />
        <View className="flex-row gap-3 border-t border-border p-5">
          <Button variant="outline" className="flex-1" onPress={() => setContacts(null)} disabled={pending}>
            <Text>{t('common.cancel')}</Text>
          </Button>
          <Button className="flex-1" onPress={confirm} disabled={pending || selected.size === 0}>
            {pending ? (
              <ActivityIndicator color={COLORS.white} />
            ) : (
              <Text>{t('safety.contacts.confirm')}</Text>
            )}
          </Button>
        </View>
      </View>
    );
  }

  const count = info?.count ?? 0;
  const synced = info?.syncedAt ? formatDate(info.syncedAt) : null;
  return (
    <View className="flex-1 bg-background">
      <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerClassName="gap-6 p-5 pb-12">
        <SettingsSection title={t('safety.contacts.title')}>
          <Text className="pt-3 text-sm text-muted-foreground">{t('safety.contacts.intro')}</Text>
          <Text className="pt-2 text-sm text-muted-foreground">{t('safety.contacts.privacy')}</Text>
        </SettingsSection>
        <SettingsSection>
          {blocks.loading ? (
            <ActivityIndicator className="py-4" color={colors.primary} />
          ) : (
            <View className="gap-1 py-3">
              <Text className="text-base font-semibold">{t('safety.contacts.count', { count })}</Text>
              {synced ? (
                <Text className="text-xs text-muted-foreground">
                  {t('safety.contacts.synced', { date: synced })}
                </Text>
              ) : null}
            </View>
          )}
          <View className="gap-3 pb-3">
            <Button onPress={startPicking} disabled={loading}>
              {loading ? (
                <ActivityIndicator color={COLORS.white} />
              ) : (
                <Text>{t(count ? 'safety.contacts.resync' : 'safety.contacts.choose')}</Text>
              )}
            </Button>
            {count ? (
              <Button variant="outline" onPress={askRemoveAll} disabled={pending}>
                <Text>{t('safety.contacts.removeAll')}</Text>
              </Button>
            ) : null}
          </View>
        </SettingsSection>
      </ScrollView>
    </View>
  );
}
