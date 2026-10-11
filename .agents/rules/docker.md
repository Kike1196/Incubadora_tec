---
trigger: glob
globs: "Dockerfile, **/Dockerfile, **/docker-compose.yml, **/docker-compose.yaml, **/compose.yml, **/compose.yaml"
description: "Docker and container configuration standards."
---

# Docker Rules

When modifying Docker configuration:

- Prefer small images.
- Use official base images.
- Do not embed secrets.
- Do not copy unnecessary files into images.
- Respect .dockerignore.
- Preserve existing ports unless a change is required.
- Use environment variables for configuration.
- Avoid running containers as root when unnecessary.
- Avoid installing unnecessary packages.

After modifying Docker configuration:

- validate the compose configuration
- attempt the relevant build
- report build errors clearly
