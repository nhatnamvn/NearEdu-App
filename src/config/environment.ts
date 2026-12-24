export function useMockServices(): boolean {
  return (process.env.NODE_ENV === "development" || process.env.NODE_ENV === "test") &&
    process.env.EXPO_PUBLIC_USE_MOCK === "true";
}
