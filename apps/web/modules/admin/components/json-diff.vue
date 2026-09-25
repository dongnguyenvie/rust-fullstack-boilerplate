<script setup lang="ts">
/**
 * Before / after of an audit event (admin.md Audit log). Top-level keys are
 * compared; changed ones are highlighted, the rest are shown dimmed so the
 * diff keeps its context. Values are pretty-printed JSON.
 */
const props = defineProps<{ before: unknown; after: unknown }>();

interface DiffRow {
  key: string;
  before: string | null;
  after: string | null;
  changed: boolean;
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return value !== null && typeof value === 'object' && !Array.isArray(value) ? (value as Record<string, unknown>) : null;
}

function show(value: unknown): string | null {
  return value === undefined ? null : JSON.stringify(value, null, 2);
}

const rows = computed<DiffRow[]>(() => {
  const before = asRecord(props.before);
  const after = asRecord(props.after);
  if (!before && !after && (props.before != null || props.after != null)) {
    // Not objects: one row with the whole values.
    const b = show(props.before ?? undefined);
    const a = show(props.after ?? undefined);
    return [{ key: '', before: b, after: a, changed: b !== a }];
  }
  const keys = [...new Set([...Object.keys(before ?? {}), ...Object.keys(after ?? {})])].sort();
  return keys.map((key) => {
    const b = show(before?.[key]);
    const a = show(after?.[key]);
    return { key, before: b, after: a, changed: b !== a };
  });
});
</script>

<template>
  <p v-if="rows.length === 0" class="text-sm text-muted-foreground">{{ $t('admin.audit.noChanges') }}</p>
  <div v-else class="overflow-x-auto rounded-md border text-xs">
    <table class="w-full border-collapse font-mono">
      <thead class="bg-muted/50 text-left font-sans text-muted-foreground">
        <tr>
          <th class="w-40 px-3 py-2 font-medium">{{ $t('admin.audit.field') }}</th>
          <th class="px-3 py-2 font-medium">{{ $t('admin.audit.before') }}</th>
          <th class="px-3 py-2 font-medium">{{ $t('admin.audit.after') }}</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="row in rows" :key="row.key" class="border-t align-top" :class="{ 'opacity-50': !row.changed }">
          <td class="px-3 py-2 font-sans font-medium">{{ row.key || '—' }}</td>
          <td class="px-3 py-2" :class="{ 'bg-destructive/10 text-destructive': row.changed && row.before !== null }">
            <pre class="whitespace-pre-wrap break-all">{{ row.before ?? '—' }}</pre>
          </td>
          <td class="px-3 py-2" :class="{ 'bg-success/10 text-success': row.changed && row.after !== null }">
            <pre class="whitespace-pre-wrap break-all">{{ row.after ?? '—' }}</pre>
          </td>
        </tr>
      </tbody>
    </table>
  </div>
</template>
