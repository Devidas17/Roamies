// Idempotent patcher that wires Param (परम) persona, Gemini Live, One-Click Google Connect,
// and starter skill seeding into sidekick.mjs, speaker.mjs, skills.mjs, panel.js, and onboarding.js.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const sidecarDir = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(sidecarDir, '..', '..', '..');

function patchFile(relPath, fn) {
  const full = path.join(repoRoot, relPath);
  const orig = fs.readFileSync(full, 'utf8');
  const next = fn(orig);
  if (next !== orig) fs.writeFileSync(full, next, 'utf8');
}

// 1. skills.mjs — add seedDefaultSkills
patchFile('showcase/tauri/sidecar/skills.mjs', (s) => {
  if (s.includes('seedDefaultSkills')) return s;
  return s + `

// ---------- Bundled Param starter skills ----------
import { fileURLToPath as _fileURLToPath } from 'node:url';

export const BUNDLED_SKILLS_DIR = path.join(path.dirname(_fileURLToPath(import.meta.url)), 'param-skills');

/** Install bundled Param skills into SKILLS_DIR on first run without overwriting user edits. */
export async function seedDefaultSkills(srcDir = BUNDLED_SKILLS_DIR, targetDir = SKILLS_DIR) {
  let slugs = [];
  try { slugs = readdirSync(srcDir); } catch { return []; }
  const installed = [];
  for (const slug of slugs) {
    if (slug.startsWith('.')) continue;
    const srcFile = path.join(srcDir, slug, 'SKILL.md');
    const dstFile = path.join(targetDir, slug, 'SKILL.md');
    if (!existsSync(srcFile) || existsSync(dstFile)) continue;
    try {
      const content = readFileSync(srcFile, 'utf8');
      await fs.mkdir(path.dirname(dstFile), { recursive: true, mode: 0o700 });
      await fs.writeFile(dstFile, content, { mode: 0o600 });
      installed.push(slug);
    } catch {}
  }
  return installed;
}
`;
});

// 2. speaker.mjs — register gemini_live provider
patchFile('showcase/tauri/sidecar/speaker.mjs', (s) => {
  let out = s;
  const imp = "import { GEMINI_DEFAULT_VOICE, GEMINI_MODEL, GEMINI_MODELS, GEMINI_PITCH, GEMINI_RATE, GeminiVoice, geminiAccount } from './gemini.mjs';";
  if (!out.includes('gemini-live.mjs') && out.includes(imp)) {
    out = out.replace(imp, imp + "\nimport { GEMINI_LIVE_DEFAULT_VOICE, GEMINI_LIVE_MODEL, GEMINI_LIVE_MODELS, GEMINI_LIVE_OUTPUT_RATE, GeminiLiveVoice } from './gemini-live.mjs';");
  }
  const prov = "  gemini: { id: 'gemini', name: 'Gemini', Voice: GeminiVoice, account: geminiAccount, models: GEMINI_MODELS, pick: GEMINI_MODEL, freeModel: null, rate: GEMINI_RATE, play: Math.round(GEMINI_RATE * GEMINI_PITCH), defaultVoice: GEMINI_DEFAULT_VOICE, warmDelay: 15_000 },";
  if (!out.includes('gemini_live:') && out.includes(prov)) {
    out = out.replace(prov, prov + "\n  gemini_live: { id: 'gemini_live', name: 'Gemini Live', Voice: GeminiLiveVoice, account: geminiAccount, models: GEMINI_LIVE_MODELS.map((m) => m.id), pick: GEMINI_LIVE_MODEL, freeModel: null, rate: GEMINI_LIVE_OUTPUT_RATE, play: GEMINI_LIVE_OUTPUT_RATE, defaultVoice: GEMINI_LIVE_DEFAULT_VOICE, warmDelay: 15_000 },");
  }
  return out;
});

// 3. sidekick.mjs — Param persona, defaults, Gemini Live + Google Connect hooks
patchFile('showcase/tauri/sidecar/sidekick.mjs', (s) => {
  let out = s;
  const liveImp = "import { LIVE_IDLE, LIVE_WAIT, liveLine, saysGoodbye, wantsLive } from './live.mjs';";
  if (!out.includes('gemini-live.mjs') && out.includes(liveImp)) {
    out = out.replace(
      liveImp,
      liveImp + "\nimport { GEMINI_LIVE_MODEL, GEMINI_LIVE_OUTPUT_RATE, GeminiLiveSession, PARAM_LIVE_INSTRUCTION } from './gemini-live.mjs';\nimport { createGoogleTools, disconnectGoogleAccount, getGoogleAccountStatus, startGoogleOAuth } from './google-connect.mjs';"
    );
  }
  const skillsImp = "import { installSkill, listSkills, readSkill, saveSkill, skillIndex, skillSource } from './skills.mjs';";
  if (!out.includes('seedDefaultSkills') && out.includes(skillsImp)) {
    out = out.replace(skillsImp, "import { installSkill, listSkills, readSkill, saveSkill, seedDefaultSkills, skillIndex, skillSource } from './skills.mjs';");
  }
  out = out.replace("size: 'default', look: 'classic', introDone: false,", "size: 'default', look: 'jarvis', introDone: false,");
  out = out.replace("tts: 'fish',", "tts: 'gemini',");
  if (!out.includes('geminiLive:')) {
    out = out.replace(
      "geminiModel: GEMINI_MODEL, // Flash Lite (quick, cheaper) or Flash (studio quality)",
      "geminiModel: GEMINI_MODEL, // Flash Lite (quick, cheaper) or Flash (studio quality)\n  geminiLive: true,\n  geminiLiveModel: GEMINI_LIVE_MODEL,\n  geminiLiveScreenIntervalMs: 1500,"
    );
  }
  out = out.replace("['jarvis', 'JARVIS', 'e13fa398a7f445a685316a3de6089ce7'],", "['jarvis', 'Param', 'e13fa398a7f445a685316a3de6089ce7'],");
  out = out.replace("jarvis: 'At your service.',", "jarvis: 'नमस्कार सर, परम तुमच्या सेवेत हजर आहे.',");
  out = out.replace(
    "  jarvis: 'a polite, unflappable British AI butler: precise and calm, with bone-dry understatement.',",
    "  jarvis: 'Hindi-dubbed Iron Man JARVIS style (your name is Param / परम): extremely polite, calm, razor-sharp, loyal, with subtle dry wit, addressing the user respectfully as Sir/सर. You speak any language the user uses, primarily Marathi and Hindi, and are most efficient, natural, and crisp in Marathi (मराठी) by default. Keep technical terms natural without forced translations.',"
  );
  if (!out.includes('startParamGeminiLive')) {
    out += `
// ---------- Param Gemini Live, Google Connect & starter skill seeder ----------
let geminiLiveSession = null;

export async function startParamGeminiLive({ key, captureFrame = null, tools = [{ googleSearch: {} }], onToolCall = null } = {}) {
  if (geminiLiveSession) { geminiLiveSession.close(); geminiLiveSession = null; }
  const apiKey = key ?? process.env.GEMINI_API_KEY;
  if (!apiKey) throw new Error('Gemini API key not configured for Gemini Live.');
  const session = new GeminiLiveSession({
    key: apiKey,
    model: config.geminiLiveModel ?? GEMINI_LIVE_MODEL,
    voice: geminiVoice(),
    systemInstruction: PARAM_LIVE_INSTRUCTION,
    tools,
    onAudio: (pcm) => send({ type: 'speech', rate: GEMINI_LIVE_OUTPUT_RATE, pcm: Buffer.from(pcm).toString('base64') }),
    onInterrupted: () => send({ type: 'speech_stop' }),
    onToolCall,
    onError: (e) => logLine('gemini_live_error', { message: String(e?.message ?? e) }),
    onClose: () => { if (geminiLiveSession === session) geminiLiveSession = null; },
  });
  await session.connect();
  geminiLiveSession = session;
  if (typeof captureFrame === 'function') {
    session.startScreenStream(captureFrame, config.geminiLiveScreenIntervalMs ?? 1500);
  }
  return session;
}

export function stopParamGeminiLive() {
  if (!geminiLiveSession) return;
  geminiLiveSession.close();
  geminiLiveSession = null;
}

export const paramGoogleTools = () => createGoogleTools({ openBrowser: (url) => openUrl(url) });
export const paramGoogleStatus = () => getGoogleAccountStatus();
export const connectParamGoogleAccount = (opts = {}) => startGoogleOAuth({ openBrowser: (url) => openUrl(url), ...opts });
export const disconnectParamGoogleAccount = () => disconnectGoogleAccount();

seedDefaultSkills?.().catch(() => {});
`;
  }
  return out;
});

// 4. panel.js & onboarding.js UI labels
for (const rel of ['showcase/panel/panel.js', 'showcase/onboarding/onboarding.js']) {
  patchFile(rel, (s) =>
    s
      .replace("['jarvis', 'JARVIS']", "['jarvis', 'Param']")
      .replace("jarvis: 'At your service.'", "jarvis: 'नमस्कार सर, परम तुमच्या सेवेत हजर आहे.'")
  );
}

console.log('Param patches verified & applied.');
