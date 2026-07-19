const DOCUMENTATION_PATH = /^(?:docs?|adr|architecture)\/.+\.(?:md|mmd)$/;

export function isDocumentationPath(candidate) {
  if (typeof candidate !== "string" || candidate.includes("\\")) return false;
  if (candidate.split("/").some((segment) => !segment || segment === "." || segment === "..")) {
    return false;
  }
  return DOCUMENTATION_PATH.test(candidate);
}

export function validatePublication({
  semanticApprovedAt,
  publicationApprovedAt,
  changedPaths,
}) {
  const errors = [];

  if (!semanticApprovedAt) {
    errors.push("semantic approval missing");
  }
  if (!publicationApprovedAt) {
    errors.push("publication approval missing");
  }

  for (const path of changedPaths) {
    if (!isDocumentationPath(path)) {
      errors.push(`publication contains non-documentation path ${path}`);
    }
  }

  return errors;
}
