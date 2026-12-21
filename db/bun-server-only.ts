import { plugin } from "bun";

// `server-only` lança fora do Next; em scripts e testes de integração é um módulo vazio.
plugin({
  name: "server-only-stub",
  setup(build) {
    build.module("server-only", () => ({ exports: {}, loader: "object" }));
  },
});
