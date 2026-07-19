import { validateReconstruction } from "./reconstruction-validator.mjs";

function validTimestamp(value) {
  return typeof value === "string" && !Number.isNaN(Date.parse(value));
}

export function validateReviewedRecord(record, reconstruction, bundle) {
  const errors = [];
  if (!validTimestamp(record.semanticApprovedAt)) {
    errors.push("semantic approval timestamp missing or invalid");
  }

  const originalClaimIds = new Set(reconstruction.claims.map((claim) => claim.id));
  const reviewedClaimIds = new Set(record.claims.map((claim) => claim.id));

  for (const claim of record.claims) {
    if (typeof claim.approved !== "boolean") {
      errors.push(`claim ${claim.id} lacks explicit approval choice`);
    }
  }
  for (const claim of record.claims) {
    if (!originalClaimIds.has(claim.id)) {
      errors.push(`reviewed record includes unknown claim ${claim.id}`);
    }
  }
  for (const claimId of originalClaimIds) {
    if (!reviewedClaimIds.has(claimId)) {
      errors.push(`reviewed record omits claim ${claimId}`);
    }
  }

  const knownRecord = {
    ...record,
    claims: record.claims.filter((claim) => originalClaimIds.has(claim.id)),
  };
  errors.push(...validateReconstruction(knownRecord, bundle));
  return errors;
}
