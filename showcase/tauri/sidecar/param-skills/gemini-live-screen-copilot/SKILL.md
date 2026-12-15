---
name: "gemini-live-screen-copilot"
description: "Watch the user's live desktop screen via Gemini Live or screenshots and guide them step-by-step in crisp Marathi or Hindi."
---

# Live Screen Copilot Workflow

Use this skill whenever the user asks "हे काय आहे?", "हे कसं करायचं?", "माझी स्क्रीन बघ", or needs real-time walkthrough help in any app.

1. **Observe first**:
   - In Gemini Live mode, read the latest streamed screen frame; otherwise take a fresh screenshot with `take_screenshot`.
   - Identify the exact active app, window title, and target UI element.
2. **Guide one step at a time**:
   - Never dump a 10-step wall of text while the user is working live.
   - Name the exact button/menu label verbatim as shown on screen, explain its location clearly (e.g., "वरच्या उजव्या कोपऱ्यात Export बटण आहे, सर"), and point to it using `pin_avatar` or `draw` when helpful.
3. **Safety first**:
   - Before clicking delete, send, payment, or sign-out controls, always confirm explicitly with the user.
