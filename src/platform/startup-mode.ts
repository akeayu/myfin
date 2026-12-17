/**
 * MYFIN Android v1 startup policy.
 *
 * Local-first is the secure default. Remote identity remains available only
 * when a build explicitly opts into the compatibility mode with "0".
 */
export type MyfinStartupMode = "local-first" | "remote-auth-compatibility";

export function resolveMyfinStartupMode(flag: string | undefined): MyfinStartupMode {
  return flag === "0" ? "remote-auth-compatibility" : "local-first";
}


/**
 * Local finance storage may open only after an explicit migration/fresh-start
 * decision and an unlocked owner session. A promoted import must still have
 * every journaled database present; otherwise fail closed and return to repair.
 */
export function canInitializeLocalFinanceDatabase(input: {
  readonly ownerUnlocked: boolean;
  readonly migrationStatus: "IMPORTING" | "PROMOTED" | "ROLLED_BACK" | "SKIPPED" | null;
  readonly promotedDatabasesMissing?: boolean;
}): boolean {
  if (!input.ownerUnlocked) return false;
  if (input.migrationStatus === "SKIPPED") return true;
  if (input.migrationStatus === "PROMOTED") return input.promotedDatabasesMissing !== true;
  return false;
}
