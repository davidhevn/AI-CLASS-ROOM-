# Public Documentation Refresh Design

## Objective

Replace inherited NotebookLM Web documentation with bilingual (Vietnamese first,
English second) documentation for AI Class Room. Public documents must describe
the current repository and deployed service without invented adoption, speed,
provider-count, release, or roadmap metrics.

## Scope

The refresh covers the root `README.md`, `ROADMAP.md`, `CHANGELOG.md`,
`CONTRIBUTING.md`, `apps/desktop/README.md`, and `apps/video-renderer/README.md`.
Existing `docs/superpowers/specs/` files remain historical design records and
are not rewritten as product claims.

## Evidence Standard

Every factual statement in public documentation must be one of:

- directly observable in committed source code;
- a completed local verification command, with its command named rather than
  a fabricated duration or benchmark;
- a deployed URL or an infrastructure state verified through the relevant CLI;
- a clearly labelled requirement, limitation, or planned item.

Unverified demos, upstream whitepapers, inherited release histories, user
counts, performance figures, and unsupported feature claims are removed. Media
assets may remain in the repository but are not linked as proof of the current
product.

## Document Structure

### Root README

Use a concise bilingual overview, feature list tied to source code, repository
layout, local setup, required configuration, validation commands, deployment
topology, and security notes. Link only to the verified production URL and the
current repository. Explain that rendered video is conditional on configured
Cloudflare R2 and Containers.

### Operational Documents

- `ROADMAP.md` separates completed work from infrastructure prerequisites and
  next improvements. It does not assign dates or delivery promises.
- `CHANGELOG.md` begins with the current AI Class Room transition and links to
  verifiable git commits; it does not claim semantic releases that do not exist.
- `CONTRIBUTING.md` uses current Bun workspace commands and directory paths.
- App-specific READMEs contain only instructions relevant to that app.

### Cloudflare Video Renderer

Document the verified state as of 2026-11-08: queues and Worker have been
created; R2 activation and Workers Paid are prerequisites for container-backed
MP4 rendering. Do not call MP4 rendering production-ready until those
prerequisites and an end-to-end render test are complete.

## Validation

Before publishing, run a stale-claim scan (`rg`) over public Markdown files,
check all local Markdown links, run the project's formatting check on changed
files where applicable, and review `git diff` for accidental secret exposure.

## Non-goals

- Do not alter product code or deployment configuration.
- Do not remove historical design specifications.
- Do not activate paid Cloudflare services or create credentials while editing
  documentation.
