# Public Pilot Data Policy

AI Class Room public pilot stores account identity, uploaded course material, generated questions, quiz answers and scores, chat history, video jobs, and learning progress.

## Rules

- Use only course material the uploader is authorized to process.
- Do not upload national IDs, health records, financial data, passwords, API keys, or confidential student records.
- Documents and videos remain in private storage and are served through short-lived signed URLs.
- Access is limited by role, lecture ownership, enrollment, and publication state.
- AI providers receive only the content required for the requested generation or grading operation.
- Logs must not contain access tokens, API keys, full uploaded documents, or full chat transcripts.

## Retention

- Failed temporary media files: deleted after each processing attempt.
- Chat history: retained for the pilot unless the user deletes it; review after 90 days.
- Video jobs and operational logs: review after 30 days.
- Quiz results and progress: retained for the pilot course, then exported or deleted by the course owner.
- Account deletion requests must remove or anonymize associated pilot data unless research retention consent applies.

## Incident handling

On suspected disclosure, disable the affected integration, rotate credentials, preserve non-sensitive audit evidence, identify affected records/users, and notify the project owner before restoring service.
