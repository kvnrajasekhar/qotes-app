export function shellLayout(width: number) {
  return {
    wide: width >= 768,
    navWidth: width >= 1280 ? 256 : width >= 1024 ? 240 : 72,
    aside: width >= 1280,
    labels: width >= 1024,
  };
}
