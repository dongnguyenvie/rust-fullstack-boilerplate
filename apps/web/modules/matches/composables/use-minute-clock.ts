/** MAT-67: the current time, ticking once a minute while mounted (match countdowns). */
export function useMinuteClock() {
  const now = ref(Date.now());
  let handle: ReturnType<typeof setInterval> | null = null;

  onMounted(() => {
    now.value = Date.now();
    handle = setInterval(() => {
      now.value = Date.now();
    }, 60_000);
  });
  onUnmounted(() => {
    if (handle) clearInterval(handle);
  });

  return now;
}
