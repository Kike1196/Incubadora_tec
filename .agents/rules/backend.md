
---
trigger: glob
globs: "**/*.java, **/*.py, **/*.cs, **/*.go"
description: "Backend engineering rules for APIs, services and business logic."
---
# Backend Rules

Maintain separation of responsibilities.

Prefer architectures similar to:

Controller
→ Service
→ Repository
→ Database

when that pattern already exists in the repository.

Controllers should:

- receive requests
- validate basic request structure
- call services
- return responses

Controllers should not contain complex business logic.

Services should contain business rules.

Repositories should handle persistence.

Always:

- validate request data
- handle exceptions
- use appropriate HTTP status codes
- avoid exposing internal exceptions directly to clients
- avoid logging credentials
- reuse existing services
- avoid duplicated database queries
- preserve existing API contracts when possible

When modifying an endpoint, check its callers before changing its response format.
