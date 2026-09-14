/**
 * Ticking mm:ss label for a future ISO timestamp (e.g. the daily like-limit reset).
 *
 * `getTarget` is called every tick rather than passed as a ref so the target
 * can change out from under it (e.g. the reset time arriving from the API
 * after mount) without the caller having to re-wire anything.
 *
 * Remaining time is a computed over (target, now) rather than a value assigned
 * on an interval: a target that resolves *after* setup must read as live the
 * moment it lands, not flash "Expired" until the next 1-second tick notices it.
 */
export function useCountdown(getTarget: () => string | null | undefined) {
  const now = ref(Date.now());
  let handle: ReturnType<typeof setInterval> | null = null;

  onMounted(() => {
    handle = setInterval(() => {
      now.value = Date.now();
    }, 1000);
  });

  onUnmounted(() => {
    if (handle) clearInterval(handle);
  });

  const remainingMs = computed(() => {
    const target = getTarget();
    return target ? new Date(target).getTime() - now.value : 0;
  });

  const expired = computed(() => remainingMs.value <= 0);
  const label = computed(() => {
    const totalSeconds = Math.max(0, Math.floor(remainingMs.value / 1000));
    const minutes = Math.floor(totalSeconds / 60);
    const seconds = totalSeconds % 60;
    return `${minutes}:${String(seconds).padStart(2, '0')}`;
  });

  return { label, expired };
}
