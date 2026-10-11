
---
name: code-review
description: Reviews code changes for correctness, regressions, security issues, maintainability and missing tests.
---
# Code Review

Review the current changes as a senior software engineer.

Do not modify files during the initial review.

Inspect the Git diff.

Evaluate:

## Correctness

- Does the implementation satisfy the requested behavior?
- Are there logical errors?
- Are edge cases handled?

## Regression risk

- Could existing functionality break?
- Were shared utilities changed?
- Were API contracts changed?

## Security

Check for:

- exposed credentials
- unsafe input handling
- injection risks
- insecure authentication changes
- excessive permissions
- sensitive information in logs

## Maintainability

Check for:

- duplicated logic
- unnecessarily complex code
- unclear naming
- unnecessary dependencies
- dead code

## Tests

Determine whether tests cover the important behavior.

## Report

Order findings by severity:

1. Critical
2. High
3. Medium
4. Low

Include the affected file and reason for every finding.
