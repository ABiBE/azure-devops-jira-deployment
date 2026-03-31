import * as tl from "azure-pipelines-task-lib/task";
import { JiraClient, DeploymentPayload } from "./jira-client";
import { extractIssueKeys, buildPipelineUrl } from "./utils";

async function run(): Promise<void> {
  try {
    // Read task inputs
    const jiraCloudUrl = tl.getInputRequired("jiraCloudUrl");
    const jiraUserEmail = tl.getInputRequired("jiraUserEmail");
    const jiraApiToken = tl.getInputRequired("jiraApiToken");
    const environmentName = tl.getInputRequired("environmentName");
    const environmentType = tl.getInputRequired("environmentType");
    const deploymentState = tl.getInput("deploymentState") || "successful";
    const issueKeysInput = tl.getInput("issueKeys");
    const issueKeyPattern = tl.getInput("issueKeyPattern") || "[A-Z][A-Z0-9]+-\\d+";

    // Read Azure DevOps pipeline variables
    const buildId = tl.getVariable("Build.BuildId") || "0";
    const buildNumber = tl.getVariable("Build.BuildNumber") || "unknown";
    const repositoryName = tl.getVariable("Build.Repository.Name") || "unknown";
    const sourceBranch = tl.getVariable("Build.SourceBranch") || "";
    const collectionUri = tl.getVariable("System.TeamFoundationCollectionUri") || "";
    const teamProject = tl.getVariable("System.TeamProject") || "";

    // Release pipeline variables (available in classic release pipelines)
    const releaseName = tl.getVariable("Release.ReleaseName");
    const releaseId = tl.getVariable("Release.ReleaseId");

    // Determine issue keys
    let issueKeys: string[];
    if (issueKeysInput) {
      issueKeys = issueKeysInput
        .split(",")
        .map((k) => k.trim())
        .filter((k) => k.length > 0);
      tl.debug(`Using provided issue keys: ${issueKeys.join(", ")}`);
    } else {
      // Extract from commit messages and branch name
      const sourceVersion = tl.getVariable("Build.SourceVersionMessage") || "";
      const textToSearch = `${sourceVersion} ${sourceBranch}`;
      issueKeys = extractIssueKeys(textToSearch, issueKeyPattern);
      tl.debug(`Extracted issue keys from commits/branch: ${issueKeys.join(", ")}`);
    }

    if (issueKeys.length === 0) {
      tl.warning(
        "No Jira issue keys found. Provide issue keys explicitly or ensure commit messages contain Jira issue keys."
      );
      tl.setResult(tl.TaskResult.SucceededWithIssues, "No Jira issue keys found");
      return;
    }

    console.log(`Found Jira issue keys: ${issueKeys.join(", ")}`);
    console.log(`Environment: ${environmentName} (${environmentType})`);
    console.log(`Deployment state: ${deploymentState}`);

    // Build pipeline URL
    const pipelineUrl = buildPipelineUrl(collectionUri, teamProject, buildId);

    // Build display name
    const displayName = releaseName
      ? `Release ${releaseName}`
      : `Build #${buildNumber}`;

    // Construct deployment payload
    const deployment: DeploymentPayload = {
      deploymentSequenceNumber: parseInt(buildId, 10),
      updateSequenceNumber: Date.now(),
      associations: [
        {
          associationType: "issueKeys",
          values: issueKeys,
        },
      ],
      displayName,
      url: pipelineUrl,
      description: `Deployed from Azure DevOps pipeline ${repositoryName}`,
      lastUpdated: new Date().toISOString(),
      state: deploymentState,
      pipeline: {
        id: `${repositoryName}-pipeline`,
        displayName: repositoryName,
        url: pipelineUrl,
      },
      environment: {
        id: environmentName.toLowerCase().replace(/\s+/g, "-"),
        displayName: environmentName,
        type: environmentType,
      },
    };

    // Submit to Jira
    const client = new JiraClient(jiraCloudUrl, jiraUserEmail, jiraApiToken);
    console.log("Submitting deployment information to Jira...");
    const result = await client.submitDeployment(deployment);

    // Process response
    if (result.acceptedDeployments && result.acceptedDeployments.length > 0) {
      console.log(
        `Deployment successfully submitted to Jira for issues: ${issueKeys.join(", ")}`
      );
    }

    if (result.rejectedDeployments && result.rejectedDeployments.length > 0) {
      const errors = result.rejectedDeployments
        .flatMap((r) => r.errors)
        .map((e) => e.message || e.errorMessages?.join(", "))
        .join("; ");
      tl.warning(`Some deployments were rejected by Jira: ${errors}`);
    }

    if (result.unknownIssueKeys && result.unknownIssueKeys.length > 0) {
      tl.warning(
        `Unknown Jira issue keys: ${result.unknownIssueKeys.join(", ")}`
      );
    }

    tl.setResult(tl.TaskResult.Succeeded, "Deployment published to Jira successfully");
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    tl.setResult(tl.TaskResult.Failed, `Failed to publish deployment to Jira: ${message}`);
  }
}

run();
