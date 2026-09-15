# AGENTS.md

<!-- INSFORGE:START -->
## InsForge backend

This project uses [InsForge](https://insforge.dev): an all-in-one, open-source Postgres-based backend (BaaS) that gives this app a database, authentication, file storage, edge functions, realtime, an AI model gateway, and payments through one platform.

- **Project:** **ai-class-room** (API base `https://di33vg9f.ap-southeast.insforge.app`)
- **Skills:** these InsForge skills are installed for supported coding agents. Reach for them before implementing any InsForge feature instead of guessing the API:
  - `insforge`: app code with the `@insforge/sdk` client (database CRUD, auth, storage, edge functions, realtime, AI, email, and Stripe payments).
  - `insforge-cli`: backend and infrastructure via the `insforge` CLI (projects, SQL, migrations, RLS policies, storage buckets, functions, secrets, payment setup, schedules, deploys).
  - `insforge-debug`: diagnosing failures (SDK/HTTP errors, RLS denials, auth and OAuth issues) and running security or performance audits.
  - `insforge-integrations`: wiring external auth providers (Clerk, Auth0, WorkOS, Better Auth, etc.) for JWT-based RLS, or the OKX x402 payment facilitator.
  - `find-skills`: discovering additional skills on demand.
- **Credentials:** app code reads keys from `.env.local`; the CLI reads `.insforge/project.json`. Never hardcode or commit keys.

Key patterns:

- Database inserts take an array: `insert([{ ... }])`.
- Reference users with `auth.users(id)`; use `auth.uid()` in RLS policies.
- For storage uploads, persist both the returned `url` and `key`.
<!-- INSFORGE:END -->

## Spec-Driven Development (SDD) Workflow
This project adheres to the Spec-Driven Development methodology using the `spec-kit` integration. All AI agents MUST follow these rules when developing features or fixing complex bugs:

1. **Spec-First Principle**: Do not generate implementation code directly from a user prompt. Instead, generate an executable specification in the `specs/` directory first.
2. **Templates**: Use the templates located in `.specify/templates/` to format your artifacts (`spec-template.md`, `plan-template.md`, `tasks-template.md`).
3. **Constitution Compliance**: Read `memory/constitution.md` and ensure any architecture choices align with the core principles, including the Simplicity Gate and UI/UX Pro Max Mandate.
4. **Phases**:
   - `Specify`: Clarify requirements and define boundaries.
   - `Plan`: Formulate a technical implementation plan.
   - `Tasks`: Create an actionable checklist.
   - `Implement`: Execute code generation incrementally using TDD.
