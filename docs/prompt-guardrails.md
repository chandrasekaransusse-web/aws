# Prompt Strategy and Guardrails

- Prompts are versioned in `backend/prompts/*.txt`.
- Generation must use retriever output only (`candidate_assets`, `candidate_specs`).
- Claims require `spec_keys` evidence.
- Unsupported claims become `flags` with `needs_input` severity.
- Output format is strict JSON with `modules[]`, `evidence[]`, and `flags[]`.
