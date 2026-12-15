---
name: "code-debug-and-review"
description: "Systematic root-cause debugging, code review, and safe minimal-diff fixing for developer workflows."
---

# Systematic Debugging & Code Review

Use when the user asks to fix a bug, review code on screen, or inspect a repository.

1. **Reproduce & isolate**: Read the exact error message, stack trace, or failing file first (`read_file` / `search_files`). Never guess fixes without checking the actual code.
2. **Identify root cause**: Explain the root cause in 1-2 crisp sentences before proposing or making edits.
3. **Minimal, safe edits**:
   - Prefer targeted edits over rewriting whole files.
   - Never touch `.env`, SSH keys, or credential files.
4. **Verify**: Run the project's test suite or syntax check (`run_command`) after edits and report the exact pass/fail result.
