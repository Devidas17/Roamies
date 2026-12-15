<h1 align="center">Param (परम)</h1>

<p align="center">
  <strong>तुमचा स्वतःचा मराठी & हिंदी JARVIS-स्टाईल AI डेस्कटॉप कंपॅनियन — Gemini Live आणि One-Click Google Connect सह.</strong><br>
  Windows, macOS आणि Linux (beta) साठी रिअल-टाइम व्हॉईस, लाईव्ह स्क्रीन व्हिजन आणि Google Workspace ऑटोमेशन.
</p>

<p align="center">
  <a href="https://github.com/Devidas17/Roamies/actions"><img src="https://img.shields.io/badge/Build-Windows%20EXE-78ffe2?style=for-the-badge&logo=windows" alt="Build Windows EXE"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/License-AGPL--3.0-blue.svg?style=for-the-badge" alt="AGPL-3.0 License"></a>
  <a href="GOOGLE_SETUP.md"><img src="https://img.shields.io/badge/Setup-Google%20%26%20Gemini%20Live-4285F4?style=for-the-badge&logo=google" alt="Google Setup"></a>
</p>

<p align="center">
  <a href="#features"><strong>वैशिष्ट्ये (Features)</strong></a> ·
  <a href="#gemini-live--google-connect"><strong>Gemini Live & Google</strong></a> ·
  <a href="#built-in-skills"><strong>७ बिल्ट-इन स्किल्स</strong></a> ·
  <a href="#get-started"><strong>बिल्ड & सेटअप</strong></a>
</p>

---

## वैशिष्ट्ये (Features)

- **Param (परम) पर्सनॅलिटी:** हिंदी-डब्ड आयर्न मॅनच्या **JARVIS** सारखा शांत, नम्र, तीक्ष्ण आणि विश्वासू सहाय्यक (*"नमस्कार सर, परम तुमच्या सेवेत हजर आहे."*). कोणतीही भाषा समजतो, प्रामुख्याने **मराठी आणि हिंदी** मध्ये बोलतो आणि **मराठीमध्ये सर्वात प्रभावी** काम करतो.
- **हॉलोग्राफिक गायरोस्कोप अवतार:** स्क्रीनवर फ्लोटिंग 3D-स्टाईल गायरोस्कोप, कर्सर HUD रेटिकल आणि कॅप्सूल/नॉच मोड.
- **वेक वर्ड व मराठी/हिंदी लाईव्ह ट्रिगर्स:** `Hey Param` वेक नेम, तसेच *"परम बोलूया"*, *"लाईव्ह सुरू कर"*, *"start gemini live"*, *"बाय परम"*, *"अलविदा सर"* सारखे थेट व्हॉईस कमांड्स.
- **स्क्रीन पाहून मदत & व्हिज्युअल कार्ड्स:** स्क्रीनवरच्या कोणत्याही ॲपमधल्या बटणावर पॉईंट करून स्टेप-बाय-स्टेप वॉकथ्रू, तसेच चार्ट्स, टाईमलाईन, फ्लोचार्ट आणि क्विझ कार्ड्स थेट स्क्रीनवर.
- **मेमरी, रिमाइंडर्स & रूटीन्स:** गोष्टी लक्षात ठेवणे, रिमाइंडर्स लावणे आणि ठरलेल्या वेळी बॅकग्राउंड एजंटकडून काम करून घेणे.

---

## Gemini Live & Google Connect

### १. Gemini Multimodal Live API (`showcase/tauri/sidecar/gemini-live.mjs`)
- **रिअल-टाइम WebSocket (`BidiGenerateContent`):** `gemini-3.8-live` (डिफॉल्ट), `gemini-3.8-live-extended-thinking` आणि `gemini-2.5-flash-native-audio-preview-12-2025` चा सपोर्ट.
- **ऑडिओ + लाईव्ह स्क्रीन व्हिजन:** 16 kHz PCM माईक स्ट्रीम, दर १.५ सेकंदांनी लाईव्ह स्क्रीनशॉट फ्रेम्स (`realtimeInput.video`), 24 kHz नेटिव्ह ऑडिओ आउटपुट (`Charon` व्हॉईस) आणि Barge-in (मध्येच बोलून थांबवणे).
- **Google Search & Tool Calling:** लाईव्ह संभाषणात थेट Google Search ग्राउंडिंग आणि टूल्स चालवण्याची सोय.

### २. One-Click Google Account Connect (`showcase/tauri/sidecar/google-connect.mjs`)
एकदाच ब्राउझरमध्ये Google Sign-In (OAuth 2.0 PKCE) करून परमिशन दिल्यावर टोकन सुरक्षितपणे सेव्ह होऊन आपोआप रिफ्रेश होतात आणि खालील टूल्स लगेच सुरू होतात:
- **Google Drive:** फाईल्स शोधणे आणि Google Docs / टेक्स्ट वाचणे (`google_drive_search`, `google_drive_read`)
- **Gmail:** इनबॉक्समधील ईमेल्स शोधणे व वाचणे (`google_gmail_list`)
- **Google Calendar:** येणारे इव्हेंट्स पाहणे व नवीन तयार करणे (`google_calendar_list`)
- **YouTube:** व्हिडिओ शोधणे व डिटेल्स आणणे (`google_youtube_search`)
- **Google Photos Picker:** सुरक्षित Picker सेशनद्वारे फोटो निवडून परमला दाखवणे (`google_photos_picker`)

संपूर्ण २ मिनिटांचा सेटअप पाहण्यासाठी **[GOOGLE_SETUP.md](GOOGLE_SETUP.md)** वाचा.

---

## ७ बिल्ट-इन स्किल्स (`showcase/tauri/sidecar/param-skills/`)

पहिल्या रनला परम या ७ स्किल्स आपोआप `~/Roamies/Skills/` मध्ये इन्स्टॉल करतो:

| स्किल | काम |
| :--- | :--- |
| `youtube-research` | YouTube व्हिडिओ सर्च, समरी, टाईमस्टॅम्प्स आणि मुख्य मुद्दे |
| `gemini-live-screen-copilot` | लाईव्ह स्क्रीन पाहून मराठी/हिंदीत स्टेप-बाय-स्टेप गाईडन्स |
| `google-ecosystem-connect` | Google Drive, Gmail, Calendar, YouTube आणि Photos Picker वर्कफ्लो |
| `deep-web-research` | प्राथमिक स्रोतांवरून अचूक फॅक्ट-चेक आणि रिसर्च |
| `code-debug-and-review` | रूट-कॉज डीबगिंग, सेफ कोड एडिट्स आणि टेस्ट व्हेरिफिकेशन |
| `marathi-hindi-bilingual-pro` | मराठी-प्रमुख आणि हिंदी-JARVIS संक्षिप्त व्हॉईस संवाद |
| `daily-jarvis-briefing` | रोजचे रिमाइंडर्स, कामं आणि टेक अपडेट्सचा ६० सेकंदांचा ब्रीफ |

---

## Get Started (बिल्ड कसे करावे?)

### लोकल डेव्हलपमेंट / बिल्ड (Windows, macOS, Linux)
आवश्यकता: **Node.js 24+**, **Rust**, आणि [Tauri v2 Prerequisites](https://v2.tauri.app/start/prerequisites/). (Windows वर **Git Bash** वापरा.)

```bash
git clone https://github.com/Devidas17/Roamies.git
cd Roamies/showcase/tauri/sidecar
node apply-param.mjs
npm ci
node test/gemini-live.test.mjs
node test/google-connect.test.mjs
cd ..
./build.sh
```

### शॉर्टकट्स (Windows / Linux X11)
- **बोलण्यासाठी:** `Ctrl+Alt` दाबून धरा (सोडल्यावर पाठवले जाईल)
- **टाईप करण्यासाठी:** `Ctrl+Shift`
- **दाखवा / लपवा:** `Ctrl+Alt+S` · **रिमाइंडर लिस्ट:** `Ctrl+Alt+L` · **थांबवण्यासाठी:** `Esc`

---

## Privacy & License

- कोणतेही अ‍ॅनालिटिक्स किंवा थर्ड-पार्टी ट्रॅकिंग नाही. Google OAuth टोकन्स `~/.gg/google-oauth.json` (`0600`) मध्ये फक्त तुमच्या डिव्हाइसवर सेव्ह होतात.
- हा प्रोजेक्ट [KenKaiii/Roamies](https://github.com/KenKaiii/Roamies) वर आधारित असून **[AGPL-3.0](LICENSE)** लायसन्सखाली ओपन-सोर्स आहे.
