/**
 * Live `h:mm:ss` until an allowance resets (DIS-32, WEB-7). Ticks every second
 * while mounted; `expired` turns true when the reset time has passed so the
 * caller can refetch the limits.
 */
export function useResetCountdown(getTarget: () => string | null | undefined) {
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
  const expired = computed(() => !!getTarget() && remainingMs.value <= 0);
  const label = computed(() => {
    const total = Math.max(0, Math.ceil(remainingMs.value / 1000));
    const hours = Math.floor(total / 3600);
    const minutes = Math.floor((total % 3600) / 60);
    const seconds = total % 60;
    const mmss = `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
    return hours > 0 ? `${hours}:${mmss}` : mmss;
  });

  return { label, expired };
}
