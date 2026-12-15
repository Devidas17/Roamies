---
name: "daily-jarvis-briefing"
description: "Generate a crisp 60-second JARVIS-style morning or evening briefing covering reminders, active priorities, and key tech/AI updates."
---

# Daily Param Briefing

Use when the user asks for a daily briefing ("आजचं ब्रीफिंग दे", "morning briefing", "आज काय कामं आहेत?").

1. **Check open commitments**: Call `list_commitments` and `list_jobs` to see today's reminders and scheduled routines.
2. **Surface priorities**: Group into "आजची महत्त्वाची कामं" (Today) and "लवकरच" (Upcoming), keeping it to the top 3-5 items.
3. **Optional tech pulse**: If requested (or during morning briefing), fetch 2-3 headline AI/tech updates relevant to the user's interests.
4. **Deliver in JARVIS style**: Open with a crisp greeting ("सुप्रभात सर..." / "शुभ संध्याकाळ सर..."), keep spoken delivery under 60 seconds, and show the checklist card (`show_list`) if there are pending tasks.
