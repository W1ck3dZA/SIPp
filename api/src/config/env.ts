/** A tiny typed reader for environment variables. Collects every problem and reports them together. */
export function readEnv(source: NodeJS.ProcessEnv, prefix: string) {
  const problems: string[] = [];
  const raw = (name: string, prefixed: boolean) => source[prefixed ? `${prefix}_${name}` : name];

  return {
    string(name: string, fallback?: string): string {
      const value = raw(name, true) ?? fallback;
      if (value === undefined) problems.push(`${prefix}_${name} is required`);
      return value ?? '';
    },
    int(name: string, fallback?: number): number {
      const text = raw(name, true);
      if (text === undefined) {
        if (fallback === undefined) problems.push(`${prefix}_${name} is required`);
        return fallback ?? 0;
      }
      const value = Number(text);
      if (!Number.isInteger(value)) problems.push(`${prefix}_${name} must be a whole number`);
      return value;
    },
    oneOf<T extends string>(name: string, allowed: readonly T[], fallback: T, prefixed = true): T {
      const value = (raw(name, prefixed) ?? fallback) as T;
      if (!allowed.includes(value)) problems.push(`${name} must be one of ${allowed.join(', ')}`);
      return value;
    },
    done(): void {
      if (problems.length) throw new Error(`Invalid configuration:\n- ${problems.join('\n- ')}`);
    },
  };
}
