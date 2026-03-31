# Jira Deployment Status

This Azure DevOps extension publishes deployment information to Jira Cloud using the [Deployments API](https://developer.atlassian.com/cloud/jira/software/rest/api-group-deployments/).

Deployment data appears directly in the **Deployments** panel of linked Jira issues.

## Features

- Automatically extracts Jira issue keys from commit messages and branch names
- Supports manual issue key specification
- Configurable environment types (production, staging, testing, development)
- Supports all deployment states (successful, failed, in_progress, pending, cancelled, rolled_back)
- Works with both build and release pipelines

## Usage

```yaml
- task: JiraDeploymentStatus@1
  inputs:
    jiraCloudUrl: 'https://myorg.atlassian.net'
    jiraUserEmail: '$(JIRA_USER_EMAIL)'
    jiraApiToken: '$(JIRA_API_TOKEN)'
    environmentName: 'Production'
    environmentType: 'production'
```

## Prerequisites

1. A Jira Cloud instance
2. A Jira API token ([Create one here](https://id.atlassian.com/manage-profile/security/api-tokens))
3. The Jira user must have permissions to update deployment information

## Inputs

| Input | Required | Description |
|-------|----------|-------------|
| `jiraCloudUrl` | Yes | Base URL of your Jira Cloud instance |
| `jiraUserEmail` | Yes | Email of the Jira user for authentication |
| `jiraApiToken` | Yes | API token for authentication (use a secret variable) |
| `environmentName` | Yes | Name of the deployment environment |
| `environmentType` | Yes | Type: production, staging, testing, development, unmapped |
| `deploymentState` | No | State of the deployment (default: successful) |
| `issueKeys` | No | Comma-separated Jira issue keys. Auto-detected if empty |
| `issueKeyPattern` | No | Regex to extract issue keys (default: `[A-Z][A-Z0-9]+-\d+`) |
