# AI CLASS ROOM Constitution

## Core Principles

### I. Spec-First Principle
Every feature or significant change must begin with a specification in the `specs/` directory before any code is written. Specifications are the lingua franca of development. Code is a downstream expression of specs.

### II. Test-Driven Imperative (NON-NEGOTIABLE)
Implementation must follow Test-Driven Development (TDD). Tests must be written and approved before implementation code is produced. Red-Green-Refactor cycle is strictly enforced.

### III. Simplicity Gate
Start simple. Use framework features directly rather than wrapping them in unnecessary abstractions. Rely on InsForge for backend capabilities (auth, db, storage, edge functions).

### IV. UI/UX Pro Max Mandate
All frontend components must adhere to the modern, premium design aesthetics detailed in the `ui-ux-pro-max` skill. This includes vibrant colors, smooth micro-animations, glassmorphism, and responsive layouts. Don't settle for basic designs.

## Additional Constraints
- Use Next.js / React (as implied by existing codebase structure).
- The project uses InsForge for the backend; never hardcode credentials, use `.env.local` keys.
- Reference users with `auth.users(id)`; use `auth.uid()` in RLS policies.

## Governance
This Constitution supersedes all other practices. All AI agents must verify compliance during the Spec and Plan phases.

**Version**: 1.0.0 | **Ratified**: 2026-09-15
