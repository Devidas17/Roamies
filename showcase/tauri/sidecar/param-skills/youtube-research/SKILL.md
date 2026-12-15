---
name: "youtube-research"
description: "Search YouTube videos, fetch transcripts or metadata, and extract key timestamps, summaries, and takeaways in Marathi, Hindi, or English."
---

# YouTube Research & Video Breakdown

When the user asks to find, summarize, or extract details from a YouTube video or channel:

1. **Identify the input**:
   - If the user gave a YouTube URL (`youtube.com/watch?v=...` or `youtu.be/...`), inspect the page or use any connected YouTube MCP server first.
   - If the user wants to search videos, open or query `https://www.youtube.com/results?search_query=<encoded query>` or use web search with `site:youtube.com`.
2. **Extract structured value**:
   - Video title, channel name, duration, and core thesis in 1-2 lines.
   - Top 3-5 key takeaways with timestamps if available.
   - Actionable steps or tools/links mentioned in the video.
3. **Language & Tone**:
   - Respond in Param's calm, respectful JARVIS style in the user's language (defaulting to crisp Marathi when unspecified).
   - If the user is in Live voice mode, give a 20-30 second spoken summary first and ask if they want a detailed card drawn on screen.
