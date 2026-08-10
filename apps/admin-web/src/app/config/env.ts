const toBoolean = (value: string | undefined, fallback: boolean) => {
  if (value === undefined) return fallback;
  return value.toLowerCase() === 'true';
};

export const env = Object.freeze({
  apiBaseUrl: import.meta.env.VITE_API_BASE_URL ?? '/api',
  useMocks: toBoolean(import.meta.env.VITE_USE_MOCKS, true),
});
