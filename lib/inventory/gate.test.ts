import { describe, expect, test } from "bun:test";
import { ROLE_PERMISSIONS, canUseAdminPanel } from "@/lib/authz";
import { firstAndLast, inventoryCan, inventoryDenied, inventoryOffers, LOGIN_NEEDED, SITE_ACCOUNT_NEEDED } from "./gate";
import { ACTION_LABELS, changes, HISTORY_GROUPS, historyHref } from "./history-labels";

describe("quem pode o quê no inventário", () => {
  test("QR: só vê; os botões aparecem e pedem para entrar", () => {
    expect(inventoryCan("viewer", "inventory:read")).toBe(true);
    for (const p of ["inventory:write", "inventory:edit", "inventory:remove", "inventory:admin", "inventory:history"] as const) expect(inventoryCan("viewer", p)).toBe(false);
    expect(inventoryOffers("viewer", "inventory:write")).toBe(true);
    expect(inventoryOffers("viewer", "inventory:edit")).toBe(true);
    expect(inventoryOffers("viewer", "inventory:remove")).toBe(true);
    expect(inventoryOffers("viewer", "inventory:admin")).toBe(false);
    expect(inventoryDenied("viewer", "inventory:write")).toBe(LOGIN_NEEDED);
  });
  test("Google: movimentos e editar sim, remover não (com a explicação), histórico e painel não", () => {
    expect(ROLE_PERMISSIONS.google).toEqual(["inventory:read", "inventory:write", "inventory:edit"]);
    expect(inventoryDenied("google", "inventory:write")).toBe(null);
    expect(inventoryDenied("google", "inventory:edit")).toBe(null);
    expect(inventoryDenied("google", "inventory:remove")).toBe(SITE_ACCOUNT_NEEDED);
    expect(inventoryOffers("google", "inventory:remove")).toBe(true);
    expect(inventoryCan("google", "inventory:admin")).toBe(false);
    expect(inventoryCan("google", "inventory:history")).toBe(false);
    expect(canUseAdminPanel("google")).toBe(false);
  });
  test("histórico só para Admin e Superadmin; as contas do site continuam a editar e a remover", () => {
    const roles = Object.keys(ROLE_PERMISSIONS) as (keyof typeof ROLE_PERMISSIONS)[];
    expect(roles.filter((r) => inventoryCan(r, "inventory:history")).sort()).toEqual(["admin", "owner"]);
    for (const r of ["owner", "admin", "editor", "member", "inventory"] as const) for (const p of ["inventory:edit", "inventory:remove"] as const) expect(inventoryCan(r, p)).toBe(true);
  });
});

test("contas Google veem o primeiro e o último nome", () => {
  expect(firstAndLast(" Ana Maria  Costa Silva ")).toBe("Ana Silva");
  expect(firstAndLast("Ana Silva")).toBe("Ana Silva");
  expect(firstAndLast("Ana")).toBe("Ana");
});

describe("textos do histórico", () => {
  test("changes só diz o que mudou", () => {
    expect(changes({ Nome: ["A", "B"], Lote: ["x", "x"], Validade: [null, ""], Dono: ["", "a equipa"] })).toBe("Nome: «A» → «B» · Dono: vazio → «a equipa»");
    expect(changes({ Descrição: ["", "x".repeat(80)] })).toBe("Descrição");
  });
  test("todas as ações têm um filtro, e o que foi apagado não tem ligação", () => {
    const groups = HISTORY_GROUPS.map((g) => g.key);
    for (const a of Object.keys(ACTION_LABELS)) expect(groups).toContain(a.split(".")[0]);
    expect(historyHref({ action: "stock.take", entity: "stock", entityId: 40 })).toBe("/inventory/stock/40");
    expect(historyHref({ action: "map.update", entity: "map", entityId: 2 })).toBe("/inventory/map?m=2");
    expect(historyHref({ action: "item.delete", entity: "item", entityId: 5 })).toBe(null);
    expect(historyHref({ action: "label.print", entity: "", entityId: null })).toBe(null);
  });
});
