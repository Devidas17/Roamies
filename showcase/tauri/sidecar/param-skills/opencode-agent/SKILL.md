---
name: "opencode-agent"
description: "Connect and delegate coding, refactoring, and repository tasks to OpenCode (API key, OpenCode Go, or local opencode CLI)."
---

# OpenCode Coding Workflow

Use this skill whenever the user asks to run a coding task via OpenCode, switch to OpenCode models, or inspect/edit a repository using `opencode`.

1. **Direct Provider Mode (Built-in)**:
   - OpenCode (`opencode` and `opencode-go`) is built directly into Param's Model → Accounts settings (`https://opencode.ai/console`).
   - Users can switch to any OpenCode model from the top model picker at any time.
2. **CLI / Local Agent Delegation**:
   - When the user asks to delegate a multi-file coding task to their local `opencode` CLI, call `run_opencode` with the target `workdir` and concise `prompt`.
   - Always summarize the exact files modified and test results in crisp Marathi/Hindi JARVIS tone.
3. **Safety**:
   - Never pass secrets, `.env` values, or OAuth tokens in CLI prompts.
