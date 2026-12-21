// Declarações mínimas do runner nativo do Bun (evita instalar bun-types).
declare module "bun:test" {
  export const describe: (name: string, fn: () => void) => void;
  export const test: (name: string, fn: () => void | Promise<void>) => void;
  export const it: typeof test;
  export function expect(actual: unknown): {
    toBe(v: unknown): void;
    toEqual(v: unknown): void;
    toBeNull(): void;
    toBeTruthy(): void;
    toBeFalsy(): void;
    toContain(v: unknown): void;
    toHaveLength(n: number): void;
    toBeGreaterThan(n: number): void;
    toMatch(r: RegExp | string): void;
    not: { toBe(v: unknown): void; toEqual(v: unknown): void; toContain(v: unknown): void };
  };
}
