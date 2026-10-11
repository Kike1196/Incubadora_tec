
---
trigger: model_decision
description: "Apply when working with databases, migrations, schemas, SQL queries or persistence models."
---
# Database Rules

Before changing the database schema:

1. Inspect the current schema.
2. Identify affected entities.
3. Identify application code depending on those entities.
4. Consider existing data.
5. Prefer migrations.

Never execute destructive operations automatically.

Avoid:

DROP DATABASE
DROP TABLE
TRUNCATE
DELETE without WHERE

unless explicitly requested and clearly justified.

For migrations:

- preserve existing data when possible
- document breaking changes
- consider rollback
- add indexes only when justified
- maintain foreign key integrity

Never connect to or modify a production database unless explicitly authorized.
