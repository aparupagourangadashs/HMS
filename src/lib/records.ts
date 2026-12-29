import type { Tx } from "@/lib/prisma";
import type { Prisma } from "@/generated/prisma/client";

const PREFIXES = {
  UHID: "UH",
  OP: "OP",
  IP: "IP",
  ADVANCE: "AR",
  OP_BILL: "OB",
  CONSULTATION: "CR",
  FINAL_BILL: "FB",
} as const;

export type Sequence = keyof typeof PREFIXES;

/**
 * Next number in a yearly sequence, e.g. OP26000042. Must run inside a transaction so the
 * counter row lock serializes concurrent requests.
 */
export async function nextNumber(tx: Tx, sequence: Sequence, at = new Date()): Promise<string> {
  const year = String(at.getFullYear()).slice(-2);
  const key = `${sequence}-${year}`;
  await tx.$executeRaw`INSERT INTO Counter (\`key\`, value) VALUES (${key}, 1) ON DUPLICATE KEY UPDATE value = value + 1`;
  const row = await tx.counter.findUniqueOrThrow({ where: { key } });
  return `${PREFIXES[sequence]}${year}${String(row.value).padStart(6, "0")}`;
}

export async function audit(
  tx: Tx,
  userId: number,
  action: string,
  entity: string,
  entityId: string | number | null,
  detail?: Prisma.InputJsonValue,
): Promise<void> {
  await tx.auditLog.create({
    data: { userId, action, entity, entityId: entityId === null ? null : String(entityId), detail },
  });
}
