// Declarações mínimas do runner nativo do Bun (evita instalar bun-types).
declare module "bun:test" {
  type Fn = () => void | Promise<void>;
  type Describe = ((name: string, fn: () => void) => void) & { skip: (name: string, fn: () => void) => void };
  export const describe: Describe;
  export const test: (name: string, fn: Fn, timeoutMs?: number) => void;
  export const it: typeof test;
  export function beforeAll(fn: Fn): void;
  export function afterAll(fn: Fn): void;
  export function beforeEach(fn: Fn): void;
  export function afterEach(fn: Fn): void;
  interface Matchers {
    toBe(v: unknown): void;
    toEqual(v: unknown): void;
    toBeNull(): void;
    toBeTruthy(): void;
    toBeFalsy(): void;
    toContain(v: unknown): void;
    toHaveLength(n: number): void;
    toBeGreaterThan(n: number): void;
    toBeLessThan(n: number): void;
    toMatch(r: RegExp | string): void;
    toMatchObject(v: unknown): void;
    toStartWith(v: string): void;
    toThrow(msg?: string | RegExp | (new (...a: never[]) => Error)): void;
  }
  export function expect(actual: unknown): Matchers & {
    not: Matchers;
    rejects: { toThrow(msg?: string | RegExp): Promise<void> };
    resolves: { toBeDefined(): Promise<void> };
  };
  export namespace expect {
    function objectContaining(v: object): unknown;
  }
  export const mock: { module(name: string, factory: () => unknown): void };
}

// Só o que db/bun-server-only.ts usa (plugin que torna `server-only` inofensivo em scripts e testes).
declare module "bun" {
  export function plugin(p: {
    name: string;
    setup(build: { module(name: string, factory: () => { exports: object; loader: string }): void }): void;
  }): void;
}
