// Idempotent Param Advanced Lite patcher for Devidas17/Roamies:
//  - Strips Fish Audio, Claude SDK runtime imports, and 670 MB Parakeet/ONNX Runtime
//  - Routes Ctrl+Alt Hold-to-Talk + Cursor Circling (ink.rs) straight to Gemini Audio transcription
//  - Wires Gemini Live (Charon), One-Click Google Connect (8 tools), OpenCode, and Google Antigravity
//  - Keeps 100% of Roamies's advanced desktop HUD, hotkeys, walkthroughs, charts, reminders, routines & tray
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const sidecarDir = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(sidecarDir, '..', '..', '..');

function patchFile(relPath, fn) {
  const full = path.join(repoRoot, relPath);
  if (!fs.existsSync(full)) return;
  const raw = fs.readFileSync(full, 'utf8');
  // Normalize Windows CRLF -> LF so all multi-line and \n-anchored patches match on windows-latest runners
  const orig = raw.replace(/\r\n/g, '\n');
  const next = fn(orig);
  if (next !== raw) fs.writeFileSync(full, next, 'utf8');
}

function removePath(relPath) {
  const full = path.join(repoRoot, relPath);
  if (fs.existsSync(full)) fs.rmSync(full, { recursive: true, force: true });
}

// 0. platform.mjs — never require 670 MB offline Parakeet voice model (voice routes to Gemini Audio)
patchFile('showcase/tauri/sidecar/platform.mjs', (s) =>
  s
    .replace("export const needsVoiceModel = (platform) => platform === 'win32' || platform === 'linux';", 'export const needsVoiceModel = () => false;')
    .replace("export const hasWakeWord = (platform) => platform === 'darwin' || needsVoiceModel(platform);", "export const hasWakeWord = (platform) => platform === 'darwin' || platform === 'win32' || platform === 'linux';")
);

// 1. skills.mjs — ensure BUNDLED_SKILLS_DIR & seedDefaultSkills exist
patchFile('showcase/tauri/sidecar/skills.mjs', (s) => {
  if (s.includes('seedDefaultSkills')) return s;
  return s + `

// ---------- Bundled Param starter skills ----------
import { fileURLToPath as _fileURLToPath } from 'node:url';

export const BUNDLED_SKILLS_DIR = path.join(path.dirname(_fileURLToPath(import.meta.url)), 'param-skills');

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

// 2. speaker.mjs — remove Fish Audio, register & default to Gemini Live (Charon)
patchFile('showcase/tauri/sidecar/speaker.mjs', (s) => {
  let out = s;
  out = out.replace(
    "import { DEFAULT_VOICE, FISH_MODELS, FREE_MODEL, FishVoice, RATE, fishAccount } from './fish.mjs';\n",
    "// Fish Audio removed in Param Advanced Lite — Gemini Live & Gemini TTS are primary.\n"
  );
  const imp = "import { GEMINI_DEFAULT_VOICE, GEMINI_MODEL, GEMINI_MODELS, GEMINI_PITCH, GEMINI_RATE, GeminiVoice, geminiAccount } from './gemini.mjs';";
  if (!out.includes('gemini-live.mjs') && out.includes(imp)) {
    out = out.replace(imp, imp + "\nimport { GEMINI_LIVE_DEFAULT_VOICE, GEMINI_LIVE_MODEL, GEMINI_LIVE_MODELS, GEMINI_LIVE_OUTPUT_RATE, GeminiLiveVoice } from './gemini-live.mjs';");
  }
  out = out.replace(/\s*fish:\s*\{[^\n]+\},\n/, '\n');
  const prov = "  gemini: { id: 'gemini', name: 'Gemini', Voice: GeminiVoice, account: geminiAccount, models: GEMINI_MODELS, pick: GEMINI_MODEL, freeModel: null, rate: GEMINI_RATE, play: Math.round(GEMINI_RATE * GEMINI_PITCH), defaultVoice: GEMINI_DEFAULT_VOICE, warmDelay: 15_000 },";
  if (!out.includes('gemini_live:') && out.includes(prov)) {
    out = out.replace(prov, prov + "\n  gemini_live: { id: 'gemini_live', name: 'Gemini Live', Voice: GeminiLiveVoice, account: geminiAccount, models: GEMINI_LIVE_MODELS.map((m) => m.id), pick: GEMINI_LIVE_MODEL, freeModel: null, rate: GEMINI_LIVE_OUTPUT_RATE, play: GEMINI_LIVE_OUTPUT_RATE, defaultVoice: GEMINI_LIVE_DEFAULT_VOICE, warmDelay: 15_000 },");
  }
  out = out.replace("model === FREE_MODEL ? 's2.1-pro' : model", 'model');
  out = out.replace('FishVoiceImpl = FishVoice, account = fishAccount, ', '');
  out = out.replace('const all = { ...PROVIDERS, fish: { ...PROVIDERS.fish, Voice: FishVoiceImpl, account }, ...providers };', 'const all = { ...PROVIDERS, ...providers };');
  out = out.replace('let P = all.fish;', 'let P = all.gemini_live ?? all.gemini;');
  return out;
});

// 3. agentrun.mjs & brain.mjs — remove ClaudeCodeAgent runtime imports (esbuild tree-shakes Claude SDK out)
patchFile('showcase/tauri/sidecar/agentrun.mjs', (s) =>
  s
    .replace("import { ClaudeCodeAgent } from './claudecode.mjs';\n", '')
    .replace(/else if \(route === 'claude-code'\)[^\n]+\n/, '')
);
patchFile('showcase/tauri/sidecar/brain.mjs', (s) =>
  s
    .replace("import { ClaudeCodeAgent } from './claudecode.mjs';\n", '')
    .replace(/const agent = cc\s*\?\s*new ClaudeCodeAgent\([^\n]+\)\s*:\s*new Agent\(\{/, 'const agent = new Agent({')
);

// 4. tools.mjs — wire Google Ecosystem (8 tools) + Antigravity + OpenCode
patchFile('showcase/tauri/sidecar/tools.mjs', (s) => {
  if (s.includes('createParamTools')) return s;
  let out = "import { createParamTools } from './param-tools.mjs';\n" + s;
  out = out.replace('    ...(focus ? [{', '    ...createParamTools({ openUrl, z, workdir }),\n    ...(focus ? [{');
  return out;
});

// 5. sidekick.mjs — Param persona, Gemini Live, Gemini Audio STT, zero Fish/Claude runtime
patchFile('showcase/tauri/sidecar/sidekick.mjs', (s) => {
  let out = s;
  out = out.replace("import { ClaudeCodeAgent, claudeCodeInstaller, closeSpare } from './claudecode.mjs';\n", 'const closeSpare = () => {};\n');
  out = out.replace(
    "import { DEFAULT_VOICE, FISH_CHOICES, FISH_LONG_AFTERS, fishVoiceId } from './fish.mjs';\n",
    "const DEFAULT_VOICE = 'Charon', FISH_CHOICES = [{ id: 'gemini-3.8-live', name: 'Gemini Live' }], FISH_LONG_AFTERS = [0, 0], fishVoiceId = () => 'Charon';\n"
  );
  const liveImp = "import { LIVE_IDLE, LIVE_WAIT, liveLine, saysGoodbye, wantsLive } from './live.mjs';";
  if (!out.includes('gemini-live.mjs') && out.includes(liveImp)) {
    out = out.replace(
      liveImp,
      liveImp + "\nimport { GEMINI_LIVE_MODEL, GEMINI_LIVE_OUTPUT_RATE, GeminiLiveSession, PARAM_LIVE_INSTRUCTION, geminiTranscribeAudio } from './gemini-live.mjs';\nimport { createGoogleTools, disconnectGoogleAccount, getGoogleAccountStatus, startGoogleOAuth } from './google-connect.mjs';"
    );
  } else if (!out.includes('geminiTranscribeAudio') && out.includes("from './gemini-live.mjs';")) {
    out = out.replace("PARAM_LIVE_INSTRUCTION } from './gemini-live.mjs';", "PARAM_LIVE_INSTRUCTION, geminiTranscribeAudio } from './gemini-live.mjs';");
  }
  if (!out.includes('seedDefaultSkills')) {
    out = out.replace(
      /import \{([^}]+)\} from '\.\/skills\.mjs';/,
      (m, inner) => `import {${inner.trim()}, seedDefaultSkills } from './skills.mjs';`
    );
  }
  out = out.replace(/const claudeCode = claudeCodeInstaller\(\{[\s\S]*?\}\);/, 'const claudeCode = { binary: () => null, ensure: async () => null, status: () => ({ installed: false }) };');
  out = out.replace(/async function claudeCodeRoute\([^)]*\)\s*\{[\s\S]*?\n\}/, 'async function claudeCodeRoute() { return null; }');
  out = out.replace(/  if \(cc\) \{\n    const sid = session\?\.id;\n    agent = new ClaudeCodeAgent\(\{[\s\S]*?    return;\n  \}\n/, '');
  out = out.replace("size: 'default', look: 'classic', introDone: false,", "size: 'default', look: 'jarvis', introDone: false,");
  out = out.replace("tts: 'fish',", "tts: 'gemini_live',");
  out = out.replace("tts: 'gemini',", "tts: 'gemini_live',");
  out = out.replace(
    "const TTS = {\n  fish: { id: 'fish', name: 'Fish Audio', secret: 'fish-audio', site: 'fish.audio' },\n  gemini: { id: 'gemini', name: 'Gemini', secret: 'gemini-tts', site: 'aistudio.google.com' },",
    "const TTS = {\n  gemini_live: { id: 'gemini_live', name: 'Gemini Live', secret: 'gemini-tts', site: 'aistudio.google.com' },\n  gemini: { id: 'gemini', name: 'Gemini', secret: 'gemini-tts', site: 'aistudio.google.com' },"
  );
  out = out.replace("const tts = () => TTS[config.tts] ?? TTS.fish;", "const tts = () => TTS[config.tts] ?? TTS.gemini_live;");
  out = out.replace("const ttsKeys = { fish: false, gemini: false };", "const ttsKeys = { gemini_live: false, gemini: false };");
  out = out.replace("const shared = id === 'gemini' ? await brainGeminiKey() : null;", "const shared = (id === 'gemini' || id === 'gemini_live') ? await brainGeminiKey() : null;");
  out = out.replace(
    "  if (ttsKeys.gemini === 'own') return;\n  if (tts().id === 'gemini') await useTts('gemini');\n  else ttsKeys.gemini = (await voiceKey('gemini').catch(() => [null, false]))[1];",
    "  if (ttsKeys.gemini === 'own' || ttsKeys.gemini_live === 'own') return;\n  if (tts().id === 'gemini' || tts().id === 'gemini_live') await useTts(tts().id);\n  else { const k = (await voiceKey('gemini').catch(() => [null, false]))[1]; ttsKeys.gemini = k; ttsKeys.gemini_live = k; }"
  );
  out = out.replace(
    "  else if (id === 'gemini') { speech.setVoice(geminiVoice()); speech.setModel(config.geminiModel); }\n  else { speech.setVoice(lookVoice()); speech.setModel(config.fishModel); speech.setLong(fishLong()); }",
    "  else if (id === 'gemini_live') { speech.setVoice(geminiVoice()); speech.setModel(config.geminiLiveModel ?? GEMINI_LIVE_MODEL); }\n  else { speech.setVoice(geminiVoice()); speech.setModel(config.geminiModel); }"
  );
  out = out.replace("if (tts().id === 'gemini') speech.setVoice(geminiVoice());", "if (tts().id === 'gemini' || tts().id === 'gemini_live') speech.setVoice(geminiVoice());");
  out = out.replace("fishKey: hasVoiceKey('fish'), geminiKey: hasVoiceKey('gemini'),", "gemini_liveKey: hasVoiceKey('gemini_live') || hasVoiceKey('gemini'), geminiKey: hasVoiceKey('gemini') || hasVoiceKey('gemini_live'),");
  out = out.replace("fishKey: hasVoiceKey('fish'), geminiKey: hasVoiceKey('gemini'),", "gemini_liveKey: hasVoiceKey('gemini_live') || hasVoiceKey('gemini'), geminiKey: hasVoiceKey('gemini') || hasVoiceKey('gemini_live'),");
  out = out.replace("geminiShared: ttsKeys.gemini === 'shared',", "geminiShared: ttsKeys.gemini === 'shared' || ttsKeys.gemini_live === 'shared',");
  out = out.replace("geminiShared: ttsKeys.gemini === 'shared',", "geminiShared: ttsKeys.gemini === 'shared' || ttsKeys.gemini_live === 'shared',");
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
  const voiceMarker = "  else if (m.type === 'voice' && m.text?.trim()) {";
  if (!out.includes('__PARAM_AUDIO_WAV__:') && out.includes(voiceMarker)) {
    const hook = `  else if (m.type === 'voice' && typeof m.text === 'string' && m.text.startsWith('__PARAM_AUDIO_WAV__:')) {
    const wavB64 = m.text.slice('__PARAM_AUDIO_WAV__:'.length);
    (async () => {
      const gKey = await brainGeminiKey() || (await voiceKey('gemini').catch(() => [null]))[0] || process.env.GEMINI_API_KEY || null;
      if (!gKey) { say('कृपया Settings → Gemini मध्ये तुमची Google AI Studio API Key टाका, सर.', 'thinking'); return; }
      let transcribed = '';
      try {
        transcribed = await geminiTranscribeAudio(wavB64, { key: gKey });
      } catch (e) {
        logLine('gemini_stt_error', { error: String(e?.message ?? e) });
        return;
      }
      const spoken = transcribed?.trim();
      if (!spoken) return;
      if (typeof m.ms === 'number') logLine('voice_final', { ms: m.ms, via: String(m.via ?? 'gemini'), chars: spoken.length });
      live.heard = true; live.waiting = false;
      if (!live.on && wantsLive(spoken)) startLive('asked');
      else if (live.on && saysGoodbye(spoken)) live.ending = true;
      onSpoken(spoken, m.area);
    })();
  }
`;
    out = out.replace(voiceMarker, hook + voiceMarker);
  }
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

// 6. Strip Parakeet/ONNX from voice-win (keep keys.rs, ink.rs, audio.rs 100% intact!)
patchFile('showcase/tauri/src-tauri/voice-win/Cargo.toml', (s) =>
  s
    .replace(/# ONNX Runtime[^\n]*\n# one,[^\n]*\nparakeet-rs = [^\n]*\n/, '')
    .replace(/parakeet-rs = [^\n]*\n/, '')
);
removePath('showcase/tauri/src-tauri/voice-win/src/onnx.rs');

patchFile('showcase/tauri/src-tauri/voice-win/src/main.rs', (s) => {
  if (s.includes('samples_to_wav_b64')) return s;
  let m = s.replace('mod onnx;\n', '').replace('use parakeet_rs::{ExecutionConfig, ParakeetTDT, Transcriber};\n', '');
  const startIdx = m.indexOf('fn model_present(dir: &Path) -> bool {');
  const endIdx = m.indexOf('// ---------- the talk session');
  if (startIdx !== -1 && endIdx !== -1) {
    const geminiEngine = `fn encode_base64(bytes: &[u8]) -> String {
    const T: &[u8; 64] = b"ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
    let mut out = String::with_capacity((bytes.len() + 2) / 3 * 4);
    for chunk in bytes.chunks(3) {
        let b0 = chunk[0] as u32;
        let b1 = if chunk.len() > 1 { chunk[1] as u32 } else { 0 };
        let b2 = if chunk.len() > 2 { chunk[2] as u32 } else { 0 };
        let n = (b0 << 16) | (b1 << 8) | b2;
        out.push(T[((n >> 18) & 63) as usize] as char);
        out.push(T[((n >> 12) & 63) as usize] as char);
        out.push(if chunk.len() > 1 { T[((n >> 6) & 63) as usize] as char } else { '=' });
        out.push(if chunk.len() > 2 { T[(n & 63) as usize] as char } else { '=' });
    }
    out
}

fn samples_to_wav_b64(audio: &[f32]) -> String {
    if audio.len() < RATE as usize / 5 { return String::new(); }
    let spec = hound::WavSpec { channels: 1, sample_rate: RATE, bits_per_sample: 16, sample_format: hound::SampleFormat::Int };
    let mut cursor = std::io::Cursor::new(Vec::<u8>::new());
    if let Ok(mut writer) = hound::WavWriter::new(&mut cursor, spec) {
        for &s in audio { let _ = writer.write_sample((s.clamp(-1.0, 1.0) * 32767.0) as i16); }
        let _ = writer.finalize();
    }
    let wav = cursor.into_inner();
    if wav.is_empty() { return String::new(); }
    format!("__PARAM_AUDIO_WAV__:{}", encode_base64(&wav))
}

fn spawn_engine(tx: Sender<Ev>) -> (Sender<Job>, thread::JoinHandle<()>) {
    let (jtx, jrx) = mpsc::channel::<Job>();
    let handle = thread::spawn(move || {
        while let Ok(first) = jrx.recv() {
            let mut jobs = vec![first];
            jobs.extend(jrx.try_iter());
            let job = match jobs.iter().rposition(|j| j.last) {
                Some(i) => jobs.swap_remove(i),
                None => jobs.pop().expect("at least one job"),
            };
            let text = if job.last { samples_to_wav_b64(&job.audio) } else { String::new() };
            if tx.send(Ev::Text { take: job.take, text, last: job.last, wake: job.wake }).is_err() { return; }
        }
    });
    (jtx, handle)
}

`;
    m = m.slice(0, startIdx) + geminiEngine + m.slice(endIdx);
  }
  m = m.replace(/\s*onnx::set_path\([^\n]+\);\n/, '\n');
  m = m.replace(/\s*if args\.iter\(\)\.any\(\|a\| a == "--test-ort"\) \{[\s\S]*?\n    \}\n/, '\n');
  m = m.replace(/\s*if let Some\(wav\) = arg\(&args, "--transcribe"\) \{[\s\S]*?\n    \}\n/, '\n');
  m = m.replace(
    /let \(engine, engine_thread\) = match &model \{[\s\S]*?\n    \};/,
    'let _ = &model;\n    let (jobs, handle) = spawn_engine(tx.clone());\n    let (engine, engine_thread) = (Some(jobs), Some(handle));'
  );
  m = m.replace('"engine": "parakeet"', '"engine": "gemini"');
  return m;
});

// 7. voice.rs, tauri.windows.conf.json, build.sh, bundle.sh — drop ONNX & Fish beats
patchFile('showcase/tauri/src-tauri/src/voice.rs', (s) => {
  let out = s.replace(
    /\s*\/\/ Microsoft's ONNX Runtime[^\n]*\n\s*#\[cfg\(any\(windows, target_os = "linux"\)\)\]\n\s*if let Ok\(dir\) = app\.path\(\)\.resource_dir\(\) \{[\s\S]*?\n    \}\n/,
    '\n'
  );
  out = out.replace(
    '    if matches!(msg.get("type").and_then(Value::as_str), Some("state" | "partial" | "level" | "final")) {\n        to_overlays(app, &ui);\n    }',
    '    if matches!(msg.get("type").and_then(Value::as_str), Some("state" | "partial" | "level" | "final")) {\n        if ui.get("text").and_then(Value::as_str).is_some_and(|t| t.starts_with("__PARAM_AUDIO_WAV__:")) {\n            ui["text"] = json!("ऐकत आहे...");\n        }\n        to_overlays(app, &ui);\n    }'
  );
  return out;
});

patchFile('showcase/tauri/src-tauri/tauri.windows.conf.json', (s) => {
  const cfg = JSON.parse(s);
  if (cfg.bundle?.resources) delete cfg.bundle.resources['onnxruntime/onnxruntime.dll'];
  return JSON.stringify(cfg, null, 2) + '\n';
});

patchFile('showcase/tauri/build.sh', (s) =>
  s
    .replace('case "$TRIPLE" in *-windows-*|*-linux-*) ./fetch-onnxruntime.sh "$TRIPLE" ;; esac\n', '# ONNX Runtime removed in Param Advanced Lite (voice routes to Gemini)\n')
    .replace('cargo build --release --locked --manifest-path "src-tauri/$h-win/Cargo.toml"', 'cargo build --release --manifest-path "src-tauri/$h-win/Cargo.toml"')
    .replace('cargo build --release --locked --manifest-path src-tauri/voice-win/Cargo.toml', 'cargo build --release --manifest-path src-tauri/voice-win/Cargo.toml')
);

patchFile('showcase/tauri/sidecar/bundle.sh', (s) =>
  s.replace('mkdir -p dist/beats && cp beats/index.json beats/*.pcm dist/beats/', 'if [ -d param-skills ]; then cp -r param-skills dist/param-skills; fi')
);

// 8. panel.js & onboarding.js — full Gemini Live UI wiring (zero Fish Audio UI)
patchFile('showcase/panel/panel.js', (s) =>
  s
    .replace("['jarvis', 'JARVIS']", "['jarvis', 'Param']")
    .replace("jarvis: 'At your service.'", "jarvis: 'नमस्कार सर, परम तुमच्या सेवेत हजर आहे.'")
    .replace("const TTS_NAMES = { fish: 'Fish Audio', gemini: 'Gemini', voicestudio: 'VoiceStudio' };", "const TTS_NAMES = { gemini_live: 'Gemini Live', gemini: 'Gemini TTS', voicestudio: 'VoiceStudio' };")
    .replace("const tts = TTS_NAMES[state.tts] ? state.tts : 'fish', T = TTS_NAMES[tts], local = tts === 'voicestudio', hasKey = local || !!state[`${tts}Key`];", "const tts = TTS_NAMES[state.tts] ? state.tts : 'gemini_live', T = TTS_NAMES[tts], local = tts === 'voicestudio', hasKey = local || !!state[`${tts}Key`] || (tts === 'gemini_live' && !!state.geminiKey);")
    .replace("const shared = tts === 'gemini' && hasKey && !!state.geminiShared;", "const shared = (tts === 'gemini' || tts === 'gemini_live') && hasKey && !!state.geminiShared;")
    .replace("if (x !== 'voicestudio' && !state[`${x}Key`])", "if (x !== 'voicestudio' && !state[`${x}Key`] && !(x === 'gemini_live' && state.geminiKey))")
    .replace(
      `{ fish: 'A voice for each look, acted out with feeling. Billed to your Fish Audio account.', gemini: "Google's voices: pick one of 30. Billed to your Google AI Studio account.", voicestudio: 'The free VoiceStudio app on this computer, in the engine and voices you set up there. Nothing leaves your computer.' }`,
      `{ gemini_live: 'Real-time Gemini Live voice (Charon) with Marathi, Hindi & English fluency. Uses your Google AI Studio key.', gemini: "Google's 30 TTS voices via Google AI Studio.", voicestudio: 'The free VoiceStudio app on this computer.' }`
    )
    .replace(
      "{ fish: 'Character voices billed by Fish Audio.', gemini: '30 voices billed by Google AI Studio.', voicestudio: 'Free voices on this computer.' }[tts]",
      "{ gemini_live: 'Real-time Marathi/Hindi/English voice via Google AI Studio.', gemini: '30 voices billed by Google AI Studio.', voicestudio: 'Free voices on this computer.' }[tts]"
    )
    .replace("tts === 'gemini' && hasKey && state.geminiVoices?.length ?", "(tts === 'gemini' || tts === 'gemini_live') && hasKey && state.geminiVoices?.length ?")
    .replace("keyForm(tts, T, (key) => send({ type: `panel_${tts}key`, key }))", "keyForm(tts, T, (key) => send({ type: tts === 'gemini_live' ? 'panel_geminikey' : `panel_${tts}key`, key }))")
    .replace("armed('Remove', 'Confirm', `${tts}key-remove`, `${tts}key_remove`, `Remove the ${T} key`)", "armed('Remove', 'Confirm', `${tts}key-remove`, tts === 'gemini_live' ? 'geminikey_remove' : `${tts}key_remove`, `Remove the ${T} key`)")
);

patchFile('showcase/onboarding/onboarding.js', (s) =>
  s
    .replace("['jarvis', 'JARVIS']", "['jarvis', 'Param']")
    .replace("jarvis: 'At your service.'", "jarvis: 'नमस्कार सर, परम तुमच्या सेवेत हजर आहे.'")
    .replace(
      "    fish: { name: 'Fish Audio', link: FISH_URL, get: 'Get a free key (affiliate link)', note: 'Spoken replies are billed to your own Fish Audio account.', send: 'ob_fishkey' },",
      "    gemini_live: { name: 'Gemini Live', link: 'https://aistudio.google.com/apikey', get: 'Get a free key', note: 'Live Marathi/Hindi/English voice via Google AI Studio (free tier available).', send: 'ob_geminikey' },"
    )
    .replace("tts: () => replies.prov ?? (TTS[state?.tts] ? state.tts : 'fish'),", "tts: () => replies.prov ?? (TTS[state?.tts] ? state.tts : 'gemini_live'),")
    .replace("hasKey: (p = replies.tts()) => (TTS[p]?.local ? state?.tts === p && !!state?.studio?.ok : !!state?.[`${p}Key`]),", "hasKey: (p = replies.tts()) => (TTS[p]?.local ? state?.tts === p && !!state?.studio?.ok : !!state?.[`${p}Key`] || (p === 'gemini_live' && !!state?.geminiKey)),")
    .replace("on: () => state?.replies === 'voice' && replies.hasKey() && (state?.tts ?? 'fish') === replies.tts(),", "on: () => state?.replies === 'voice' && replies.hasKey() && (state?.tts ?? 'gemini_live') === replies.tts(),")
    .replace("showRow($('gvoice-row'), mode === 'voice' && t !== TTS.fish && saved);", "showRow($('gvoice-row'), mode === 'voice' && saved);")
    .replace("replies.tts() === 'gemini' && state?.geminiShared", "(replies.tts() === 'gemini' || replies.tts() === 'gemini_live') && state?.geminiShared")
);

// 9. Remove Fish Audio & Claude runtime files
for (const rel of ['showcase/tauri/sidecar/fish.mjs', 'showcase/tauri/sidecar/claudecode.mjs', 'showcase/tauri/sidecar/beats']) {
  removePath(rel);
}

// 10. Strict post-patch verification
for (const rel of [
  'showcase/tauri/sidecar/sidekick.mjs',
  'showcase/tauri/sidecar/speaker.mjs',
  'showcase/tauri/sidecar/brain.mjs',
  'showcase/tauri/sidecar/agentrun.mjs',
]) {
  const full = path.join(repoRoot, rel);
  if (!fs.existsSync(full)) continue;
  const body = fs.readFileSync(full, 'utf8');
  if (body.includes('./claudecode.mjs') || body.includes('./fish.mjs')) {
    throw new Error(`apply-param verification failed: leftover removed import in ${rel}`);
  }
}

console.log('Param Advanced Lite patches verified & applied (zero Fish/Claude/ONNX).');
