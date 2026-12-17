/** Disposable synthetic source databases are distinct from NIWAY restore targets. */
export interface NiwayAcceptanceFixtureDatabase {
  readonly targetDatabase: string;
  readonly sourceDatabase: string;
}
export function niwayAcceptanceFixtureDatabasePlan(): readonly NiwayAcceptanceFixtureDatabase[] {
  return [
    { targetDatabase: "myfin_finance_v2", sourceDatabase: "niway_acceptance_personal_source" },
    { targetDatabase: "myfin_business_0123456789abcdef0123456789abcdef", sourceDatabase: "niway_acceptance_business_source" }
  ];
}
