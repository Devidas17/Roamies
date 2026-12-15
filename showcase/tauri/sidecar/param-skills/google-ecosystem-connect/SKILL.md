---
name: "google-ecosystem-connect"
description: "Connect the user's Google account once via OAuth PKCE and access Google Drive, Gmail, Calendar, YouTube, and Photos Picker with permission."
---

# Param Google Ecosystem Workflow

Use this skill whenever the user asks about their Google Drive files, Gmail emails, Google Calendar events, YouTube videos/playlists, or Google Photos.

1. **Check connection first**:
   - Call `google_account_status`.
   - If not connected, inform the user politely in Marathi/Hindi ("सर, तुमचं Google अकाउंट अजून जोडलेलं नाही; मी ब्राउझरमध्ये Google परमिशन स्क्रीन उघडतो") and invoke `google_connect`.
2. **Use the exact Google tool**:
   - Drive: `google_drive_search` → `google_drive_read`
   - Gmail: `google_gmail_list`
   - Calendar: `google_calendar_list`
   - YouTube: `google_youtube_search`
   - Photos: `google_photos_picker` (open the returned `pickerUri` so the user selects photos safely).
3. **Privacy & clarity**:
   - Never expose raw access tokens or refresh tokens in replies.
   - Summarize results cleanly in Param's crisp Marathi-first JARVIS tone.
