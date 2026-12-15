# Param (परम) — One-Click Google Account & Gemini Live Setup Guide

या २ मिनिटांच्या सेटअपनंतर तुम्ही एकदाच तुमच्या Google अकाउंटने Sign in करून **Google Drive, Gmail, Calendar, YouTube, Photos Picker** आणि **Gemini Live** वापरू शकता.

---

## Step 1: Google AI Studio API Key मिळवा (Gemini + Gemini Live साठी)
1. [Google AI Studio API Keys](https://aistudio.google.com/apikey) वर जा.
2. **Create API Key** वर क्लिक करा आणि key कॉपी करा.
3. तुमच्या सिस्टीममध्ये सेट करा (किंवा Roamies/Param मध्ये **Model → Accounts → Gemini** आणि **Settings → Voice → Gemini** मध्ये पेस्ट करा):
   ```bash
   export GEMINI_API_KEY="AIza..."
   ```

---

## Step 2: मोफत Google OAuth Desktop Client ID बनवा (Drive, Gmail, Calendar, YouTube, Photos साठी)
1. [Google Cloud Console](https://console.cloud.google.com/) उघडा आणि नवीन प्रोजेक्ट तयार करा (उदा. `Param-Assistant`).
2. **APIs & Services → Library** मध्ये जाऊन हे APIs **Enable** करा:
   - Google Drive API
   - Gmail API
   - Google Calendar API
   - Google Tasks API
   - YouTube Data API v3
   - Google Photos Picker API
3. **APIs & Services → OAuth consent screen**:
   - User Type: **External** निवडा, App name `Param` टाका.
   - **Test users** मध्ये तुमचा स्वतःचा Gmail पत्ता ॲड करा (यामुळे Google Verification ची गरज लागत नाही!).
4. **APIs & Services → Credentials → Create Credentials → OAuth client ID**:
   - Application type: **Desktop app** निवडा.
   - मिळालेला **Client ID** (आणि Client Secret असल्यास) एन्व्हायर्नमेंट व्हेरिएबलमध्ये सेट करा:
     ```bash
     export GOOGLE_OAUTH_CLIENT_ID="xxxx.apps.googleusercontent.com"
     export GOOGLE_OAUTH_CLIENT_SECRET="GOCSPX-..." # optional for Desktop PKCE
     ```

---

## Step 3: बिल्ड करा आणि कनेक्ट करा
```bash
cd showcase/tauri/sidecar
node apply-param.mjs
npm ci
node test/gemini-live.test.mjs
node test/google-connect.test.mjs
cd ..
./build.sh
```
ॲप सुरू झाल्यावर परमला फक्त सांगा: **"माझं Google अकाउंट कनेक्ट कर"** — ब्राउझरमध्ये एकदाच Google चा परमिशन स्क्रीन उघडेल आणि टोकन सुरक्षितपणे `~/.gg/google-oauth.json` मध्ये सेव्ह होऊन आपोआप रिफ्रेश होत राहील.

> **टीप:** Google च्या नियमांनुसार तुमचं consumer Gemini वेब सबस्क्रिप्शन (AI Pro/Ultra) थेट थर्ड-पार्टी API म्हणून वापरता येत नाही; त्यासाठी Step 1 मधील Google AI Studio API Key (ज्याचा Free Tier उपलब्ध आहे) वापरली जाते.
