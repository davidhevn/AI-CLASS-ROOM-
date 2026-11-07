# FPT custom provider reliability

## Goal

Make the OpenAI-compatible provider work reliably with FPT AI Factory's
Serverless Inference gateway for chat and custom embeddings.

## Problem

The credential editor updates the most recently displayed credential, while
the runtime selects the oldest credential for a provider. This can make the
runtime decrypt an obsolete credential. In addition, the model settings page
has no way to store an embedding dimension for a custom provider; FPT's
`Vietnamese_Embedding` returns vectors with 1024 dimensions.

## Design

1. The runtime resolves a provider credential by the most recently updated
   row. This matches the settings UI, which surfaces the latest credential.
2. The model settings page exposes a required positive integer dimension when
   the chosen embedding provider accepts custom models. The saved dimension is
   sent with the existing AI configuration update.
3. The provider credential test and model runtime translate AES-GCM
   authentication failures into a safe recovery message that tells the user to
   save the API key again. Raw cryptographic error details remain server-only.

## Validation

- Unit-test credential ordering and the decrypt-error mapping.
- Typecheck, lint, production build.
- Deploy, save the FPT credential, set chat to `DeepSeek-V4.1-Flash` and
  embedding to `Vietnamese_Embedding` with dimension `1024`.
- Measure one contextual Q&A request, one question-bank generation batch, and
  report latency separately from the raw FPT chat and embedding probes.
