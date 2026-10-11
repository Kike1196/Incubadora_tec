
---
name: implement-feature
description: Plans and implements a software feature while preserving the existing architecture and verifying the result.
---
# Feature Implementation

## Phase 1 - Understand

Before writing code:

1. Read AGENTS.md.
2. Inspect relevant architecture.
3. Search for existing implementations.
4. Identify affected modules.
5. Identify dependencies.
6. Identify tests.

## Phase 2 - Plan

Produce a short plan containing:

- objective
- affected files
- files to create
- implementation strategy
- risks
- verification strategy

For major architectural changes, request review before proceeding.

## Phase 3 - Implement

Implement the smallest coherent solution.

Follow:

- existing architecture
- naming conventions
- coding style
- project patterns

Avoid unrelated refactors.

## Phase 4 - Verify

Run the verify-change procedure.

## Phase 5 - Review

Inspect the final diff.

Look for:

- accidental modifications
- debug statements
- unused imports
- unused files
- credentials
- regressions

## Phase 6 - Report

Provide:

### Implemented

### Changed files

### Verification

### Remaining risks
