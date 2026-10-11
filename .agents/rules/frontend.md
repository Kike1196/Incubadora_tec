
---
trigger: glob
globs: "**/*.ts, **/*.tsx, **/*.js, **/*.jsx, **/*.css, **/*.scss"
description: "Frontend engineering standards for JavaScript, TypeScript and UI files."
---
# Frontend Rules

When modifying frontend code:

- Reuse existing components before creating new ones.
- Preserve the current design system.
- Avoid duplicated API requests.
- Keep UI components focused.
- Move reusable business logic into services, hooks or utilities.
- Maintain responsive behavior.
- Maintain accessibility.
- Avoid unnecessary state.
- Avoid deeply nested conditional rendering.
- Handle loading states.
- Handle empty states.
- Handle API errors.
- Avoid hardcoded URLs.
- Avoid hardcoded credentials.
- Follow existing folder conventions.

Before creating a new component, search for an existing equivalent.

Do not redesign unrelated parts of the interface.
