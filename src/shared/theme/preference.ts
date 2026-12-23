export type ResolvedTheme = "light" | "dark";
export type ThemePreference = "system" | ResolvedTheme;

export function resolveTheme(choice: ThemePreference, scheme?: string | null): ResolvedTheme {
  return choice === "system" ? (scheme === "dark" ? "dark" : "light") : choice;
}

export function preferenceStore(storage: {
  read(): Promise<string | null>;
  write(value: ThemePreference): Promise<void>;
}) {
  let queue = Promise.resolve();
  let revision = 0;
  return {
    async load(): Promise<{ value: ThemePreference; failed: boolean }> {
      try {
        const raw = await storage.read();
        return { value: raw === "dark" || raw === "light" ? raw : "system", failed: false };
      } catch {
        return { value: "system", failed: true };
      }
    },
    save(value: ThemePreference, report: (failed: boolean) => void) {
      const current = ++revision;
      queue = queue.then(async () => {
        let failed = false;
        try { await storage.write(value); } catch { failed = true; }
        if (current === revision) report(failed);
      });
      return queue;
    },
  };
}
