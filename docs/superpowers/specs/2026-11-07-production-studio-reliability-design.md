# Production Studio reliability

## Goal

Make the Studio workflows tested in production truthful and recoverable:
links are usable only when they produced retrievable chunks, audio never offers
an unavailable TTS backend, and web research distinguishes missing search setup
from a genuine empty result set.

## Decisions

1. Ingestion treats zero extracted chunks as an error. `ingestFile` and
   `ingestLink` must not mark a source `ready` unless at least one chunk was
   inserted and embedded. The persisted error explains that no readable text
   was extracted and the existing retry UI remains usable.
2. The web deployment disables in-process Kokoro by default. A hosted audio
   run requires either `KOKORO_BASE_URL` or a Deepgram key. The audio API
   exposes the provider availability before generation; the modal disables
   unavailable choices, selects an available default, and maps server errors
   to localized recovery guidance.
3. Research runtime failures due to absent web-search credentials are emitted
   as a configuration error, not silently folded into a zero-source report.
   The UI directs the user to Settings → Web Search. Other provider failures
   retain their detail for diagnostics while showing a concise localized
   message.
4. Existing artifact generation behaviour and provider/model choices remain
   unchanged. This change only improves readiness gates, provider selection,
   failure classification, and visible progress so it does not add cost.

## Validation

- Unit coverage for zero-chunk ingestion and search-configuration error
  classification.
- Typecheck, scoped Biome check, and production web build.
- Deploy production; create a new notebook, import a readable PDF and an
  unreadable/empty URL, run web search with no configured provider, and verify
  the Audio modal exposes only configured providers.
