# Workspace Agent Instructions

## Mandatory Prompt Logging (`Prompts.md`)

Every agent operating in this workspace **must** log every user prompt to `Prompts.md` in the workspace root (`d:\Experiments\git avalanche 2026 prompathon\Prompts.md`) before finishing the turn.

For each user prompt, append a new numbered section (`## Prompt N`) containing:
1. **Timestamp (Local)** and **Timestamp (UTC)** from the turn metadata.
2. **Open / Referenced Files** (active document, cursor line if provided, other open documents, and `@[...]` mentions).
3. **Verbatim Prompt** in a fenced `text` code block.
4. **Context Retrieved With This Prompt** — a concise bulleted summary of all files read, web searches run, commands/scripts executed, and key facts/sources retrieved to answer the prompt.

Do not overwrite or delete previous prompt entries; always append in chronological order.

