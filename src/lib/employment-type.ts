/**
 * What kind of engagement a job offer is.
 *
 * Mirrors the backend `EmploymentType` enum, and the client's own copy at
 * `rabotka-client/src/lib/employment-type.ts`. The admin uses the raw enum
 * values rather than the French labels in most places, so only the pieces the
 * back office actually renders are duplicated here.
 */
export const EMPLOYMENT_TYPE_VALUES = [
  "MISSION",
  "CDD",
  "CDI",
  "STAGE",
  "CONSULTANT",
  "INTERIM",
  "APPRENTISSAGE",
  "VOLONTARIAT",
] as const;

export type EmploymentTypeValue = (typeof EMPLOYMENT_TYPE_VALUES)[number];

/**
 * The uppercase enum values themselves — identical to the client's map, so the
 * same offer never reads "Mission" in one surface and "MISSION" in the other.
 */
export const EMPLOYMENT_TYPE_LABELS: Record<EmploymentTypeValue, string> = {
  MISSION: "MISSION",
  CDD: "CDD",
  CDI: "CDI",
  STAGE: "STAGE",
  CONSULTANT: "CONSULTANT",
  INTERIM: "INTÉRIM",
  APPRENTISSAGE: "APPRENTISSAGE",
  VOLONTARIAT: "VOLONTARIAT",
};

/**
 * A one-off mission must have a date: when it takes place. A CDI, CDD or stage
 * may carry an application deadline or none (the column then renders "—").
 */
export function requiresClosingDate(
  type: EmploymentTypeValue | string | null | undefined,
): boolean {
  return (type ?? "MISSION") === "MISSION";
}
