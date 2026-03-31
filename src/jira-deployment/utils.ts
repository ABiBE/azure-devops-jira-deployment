/**
 * Extract Jira issue keys from text using a regex pattern.
 */
export function extractIssueKeys(text: string, pattern: string): string[] {
  const regex = new RegExp(pattern, "g");
  const matches = text.match(regex);
  if (!matches) {
    return [];
  }
  // Deduplicate
  return [...new Set(matches)];
}

/**
 * Build the URL to the Azure DevOps build/pipeline run.
 */
export function buildPipelineUrl(
  collectionUri: string,
  project: string,
  buildId: string
): string {
  const base = collectionUri.replace(/\/+$/, "");
  const encodedProject = encodeURIComponent(project);
  return `${base}/${encodedProject}/_build/results?buildId=${buildId}`;
}
