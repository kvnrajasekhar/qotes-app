export interface ReducedMotionSource {
  isReduceMotionEnabled(): Promise<boolean>;
  addEventListener(
    event: 'reduceMotionChanged',
    listener: (enabled: boolean) => void,
  ): { remove(): void } | undefined;
}

export function subscribeReducedMotion(source: ReducedMotionSource, onChange: (enabled: boolean) => void) {
  let active = true;
  let receivedEvent = false;
  const subscription = source.addEventListener('reduceMotionChanged', (enabled) => {
    receivedEvent = true;
    if (active) onChange(enabled);
  });
  void source
    .isReduceMotionEnabled()
    .then((enabled) => {
      if (active && !receivedEvent) onChange(enabled);
    })
    .catch(() => {
      if (active && !receivedEvent) onChange(true);
    });
  return () => {
    active = false;
    subscription?.remove();
  };
}
