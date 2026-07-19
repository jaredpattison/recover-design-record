export function validateDocumentationContent(markdown, expectedMarkdown) {
  return markdown === expectedMarkdown
    ? []
    : ["documentation differs from deterministic compiler output"];
}
