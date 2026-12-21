/** Problema do pedido (mostrado ao utilizador), por oposição a uma falha interna. */
export class InventoryError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "InventoryError";
  }
}

/** Usar algo reservado para outros: o pedido pode ser repetido com `overrideReserved` depois de confirmado. */
export class ConflictError extends InventoryError {
  constructor(message: string) {
    super(message);
    this.name = "ConflictError";
  }
}

/** Alguém guardou a coisa depois de a abrires (concorrência otimista, campo `version`). */
export class ChangedError extends InventoryError {
  constructor() {
    super("Alguém alterou isto enquanto o editavas. Recarrega para ver as alterações e tenta de novo.");
    this.name = "ChangedError";
  }
}

export class NotFoundError extends InventoryError {
  constructor(what = "Não encontrado") {
    super(what);
    this.name = "NotFoundError";
  }
}

export class ForbiddenOwnerError extends InventoryError {
  constructor(message = "Só quem é dono disto (ou um admin do inventário) o pode alterar.") {
    super(message);
    this.name = "ForbiddenOwnerError";
  }
}

export function fail(message: string): never {
  throw new InventoryError(message);
}
