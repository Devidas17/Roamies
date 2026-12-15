import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {
  GEMINI_LIVE_DEFAULT_VOICE,
  GEMINI_LIVE_MODEL,
  GeminiLiveSession,
  GeminiLiveVoice,
  PARAM_LIVE_INSTRUCTION,
  buildLiveSetup,
} from '../gemini-live.mjs';
import { saysGoodbye, wantsLive } from '../live.mjs';
import { BUNDLED_SKILLS_DIR, parseSkillFile, seedDefaultSkills } from '../skills.mjs';
import { DEFAULT_WAKE_NAME } from '../wakename.mjs';

class FakeWebSocket {
  constructor(url) {
    this.url = url;
    this.OPEN = 1;
    this.readyState = 1;
    this.sent = [];
    this.listeners = {};
    FakeWebSocket.last = this;
    queueMicrotask(() => this._emit('open', {}));
  }
  addEventListener(type, fn) {
    (this.listeners[type] ??= []).push(fn);
  }
  send(data) {
    const parsed = JSON.parse(data);
    this.sent.push(parsed);
    if (parsed.setup) {
      queueMicrotask(() => this._emit('message', { data: JSON.stringify({ setupComplete: {} }) }));
    }
  }
  close() {
    this.readyState = 3;
    this._emit('close', { code: 1000, reason: 'closed' });
  }
  _emit(type, ev) {
    for (const fn of this.listeners[type] ?? []) fn(ev);
  }
}

async function run() {
  const payload = buildLiveSetup();
  assert.equal(payload.setup.model, `models/${GEMINI_LIVE_MODEL}`);
  assert.equal(payload.setup.generationConfig.speechConfig.voiceConfig.prebuiltVoiceConfig.voiceName, GEMINI_LIVE_DEFAULT_VOICE);
  assert.ok(payload.setup.systemInstruction.parts[0].text.includes('परम'));
  assert.ok(PARAM_LIVE_INSTRUCTION.includes('JARVIS'));

  const audioOut = [];
  let interrupted = false;
  let turnDone = false;
  const session = new GeminiLiveSession({
    key: 'test-key',
    WebSocketImpl: FakeWebSocket,
    onAudio: (pcm) => audioOut.push(pcm),
    onInterrupted: () => { interrupted = true; },
    onTurnComplete: () => { turnDone = true; },
    onToolCall: async (calls) => calls.map((c) => ({ id: c.id, name: c.name, response: { ok: true, title: 'Demo Video' } })),
  });

  await session.connect();
  assert.ok(FakeWebSocket.last.url.includes('BidiGenerateContent?key=test-key'));
  assert.equal(session.ready, true);

  assert.equal(session.sendAudio(Buffer.from([1, 2, 3, 4])), true);
  assert.equal(session.sendScreenFrame(Buffer.from('fake-jpeg-bytes'), 'image/jpeg'), true);
  assert.equal(session.sendText('स्क्रीनवर काय दिसतंय सर?'), true);

  const sent = FakeWebSocket.last.sent;
  assert.equal(sent[1].realtimeInput.audio.mimeType, 'audio/pcm;rate=16000');
  assert.equal(sent[2].realtimeInput.video.mimeType, 'image/jpeg');
  assert.equal(sent[3].realtimeInput.text, 'स्क्रीनवर काय दिसतंय सर?');

  FakeWebSocket.last._emit('message', {
    data: JSON.stringify({
      toolCall: { functionCalls: [{ id: 'fc-1', name: 'youtube_research', args: { q: 'Roamies' } }] },
    }),
  });
  await new Promise((r) => setTimeout(r, 10));
  const toolResp = FakeWebSocket.last.sent.find((m) => m.toolResponse);
  assert.equal(toolResp.toolResponse.functionResponses[0].id, 'fc-1');

  FakeWebSocket.last._emit('message', {
    data: JSON.stringify({
      serverContent: {
        interrupted: true,
        modelTurn: { parts: [{ inlineData: { mimeType: 'audio/pcm;rate=24000', data: Buffer.from([10, 20, 30, 40]).toString('base64') } }] },
        turnComplete: true,
      },
    }),
  });
  await new Promise((r) => setTimeout(r, 10));
  assert.equal(interrupted, true);
  assert.equal(turnDone, true);
  assert.equal(audioOut.length, 1);
  assert.equal(audioOut[0].length, 4);
  session.close();

  let voiceEnded = false;
  let voiceAudio = 0;
  const v = new GeminiLiveVoice({
    key: 'test-key',
    WebSocketImpl: FakeWebSocket,
    onAudio: (b) => { voiceAudio += b.length; },
    onEnd: () => { voiceEnded = true; },
    onError: (e) => { throw e; },
  }).open();
  v.say('नमस्कार सर, परम तुमच्या सेवेत हजर आहे.');
  v.end();
  await new Promise((r) => setTimeout(r, 15));
  FakeWebSocket.last._emit('message', {
    data: JSON.stringify({
      serverContent: {
        modelTurn: { parts: [{ inlineData: { mimeType: 'audio/pcm;rate=24000', data: Buffer.from([1, 2, 3, 4]).toString('base64') } }] },
        turnComplete: true,
      },
    }),
  });
  await new Promise((r) => setTimeout(r, 15));
  assert.equal(voiceAudio, 4);
  assert.equal(voiceEnded, true);

  assert.equal(DEFAULT_WAKE_NAME, 'Param');
  assert.equal(wantsLive('परम बोलूया'), true);
  assert.equal(wantsLive('start gemini live'), true);
  assert.equal(saysGoodbye('बाय परम'), true);
  assert.equal(saysGoodbye('अलविदा सर'), true);

  const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'param-skills-test-'));
  const seeded = await seedDefaultSkills(BUNDLED_SKILLS_DIR, tmpDir);
  assert.equal(seeded.length, 7);
  for (const slug of seeded) {
    const raw = await fs.readFile(path.join(tmpDir, slug, 'SKILL.md'), 'utf8');
    const parsed = parseSkillFile(raw, slug);
    assert.ok(parsed.name.length > 0);
    assert.ok(parsed.description.length > 10);
    assert.ok(parsed.steps.length > 50);
  }
  await fs.rm(tmpDir, { recursive: true, force: true });

  console.log('ALL PARAM + GEMINI LIVE + SKILLS TESTS PASSED (7 skills verified)');
}

run().catch((e) => { console.error(e); process.exit(1); });
