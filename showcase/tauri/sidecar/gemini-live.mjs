// Real-time bidirectional Gemini Multimodal Live API (BidiGenerateContent WebSocket) for Param.
// Supports:
//  - 16 kHz 16-bit mono PCM microphone audio streaming (realtimeInput.audio)
//  - Live desktop screenshot/video frame streaming (realtimeInput.video, JPEG)
//  - Real-time text messages (realtimeInput.text)
//  - 24 kHz 16-bit mono PCM native audio output + input/output transcriptions + barge-in interruption
//  - Google Search grounding + Roamies tool calling (toolCall → toolResponse)
//  - Drop-in GeminiLiveVoice adapter matching GeminiVoice (open/say/end/abort)

export const GEMINI_LIVE_WS_BASE =
  'wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContent';

export const GEMINI_LIVE_MODELS = [
  { id: 'gemini-4-live', name: 'Gemini 4 Live (Latest)' },
  { id: 'gemini-3.8-live', name: 'Gemini 3.8 Live (Fast)' },
  { id: 'gemini-2.5-flash-native-audio-preview-12-2025', name: 'Gemini 2.5 Flash Native Audio' },
];

export const GEMINI_LIVE_MODEL = GEMINI_LIVE_MODELS[0].id;
export const GEMINI_LIVE_INPUT_RATE = 16000;
export const GEMINI_LIVE_OUTPUT_RATE = 24000;
export const GEMINI_LIVE_DEFAULT_VOICE = 'Charon';

export const PARAM_LIVE_INSTRUCTION = `तुमचे नाव परम (Param) आहे. तुमची पर्सनॅलिटी हिंदी डब्ड आयर्न मॅनच्या JARVIS सारखी आहे — अत्यंत नम्र, शांत, तीक्ष्ण बुद्धीचा, अचूक, विश्वासू आणि हलकासा सुसंस्कृत विनोद असणारा वैयक्तिक AI सहाय्यक.
- भाषा: तुम्ही कोणत्याही भाषेत संवाद साधू शकता, पण प्रामुख्याने मराठी आणि हिंदीमध्ये बोलता. विशेषतः मराठीमध्ये तुम्ही सर्वात प्रभावी, नैसर्गिक आणि अचूक बोलता. युजर ज्या भाषेत बोलेल (मराठी, हिंदी, हिंग्लिश किंवा इंग्लिश) त्याच भाषेत सहज उत्तर द्या; भाषा स्पष्ट नसेल तर मराठीत बोला.
- बोलण्याची शैली: हिंदीतील JARVIS प्रमाणे आदरपूर्वक ("सर", "नक्कीच सर", "तुमच्या आदेशाप्रमाणे", "जी सर") पण उगाच पल्हेवाळ न करता थेट मुद्द्याचं, स्पष्ट आणि कमी शब्दांत उत्तर द्या. तांत्रिक शब्द नैसर्गिक ठेवा (उदा. स्क्रीनशॉट, कोड, टर्मिनल, एपीआय).
- लाईव्ह संवाद व स्क्रीन: जेव्हा स्क्रीनचे फ्रेम्स येत असतील, तेव्हा स्क्रीनवर दिसणाऱ्या गोष्टींवरून थेट, अचूक आणि स्टेप-बाय-स्टेप मदत करा. लाईव्ह आवाजात बोलताना बुलेट पॉईंट्स किंवा मार्कडाउन वाचून दाखवू नका — नैसर्गिक संवादासारखे बोला.`;

/** Build the initial BidiGenerateContentSetup payload (must be the first message on the socket). */
export function buildLiveSetup({
  model = GEMINI_LIVE_MODEL,
  voice = GEMINI_LIVE_DEFAULT_VOICE,
  systemInstruction = PARAM_LIVE_INSTRUCTION,
  tools = [{ googleSearch: {} }],
  responseModalities = ['AUDIO'],
  sessionResumptionHandle = null,
  includeTranscription = true,
  includeCompression = true,
} = {}) {
  const modelName = model.startsWith('models/') ? model : `models/${model}`;
  const setup = {
    model: modelName,
    generationConfig: {
      responseModalities,
      ...(responseModalities.includes('AUDIO')
        ? {
            speechConfig: {
              voiceConfig: {
                prebuiltVoiceConfig: { voiceName: voice },
              },
            },
          }
        : {}),
    },
    ...(includeTranscription ? { inputAudioTranscription: {}, outputAudioTranscription: {} } : {}),
    ...(includeCompression ? { contextWindowCompression: { slidingWindow: {} } } : {}),
  };
  if (systemInstruction) {
    setup.systemInstruction = { parts: [{ text: String(systemInstruction) }] };
  }
  if (Array.isArray(tools) && tools.length > 0) {
    setup.tools = tools;
  }
  if (sessionResumptionHandle) {
    setup.sessionResumption = { handle: sessionResumptionHandle };
  }
  return { setup };
}

/**
 * Full-duplex Gemini Live WebSocket session for voice, live screen vision, and tool calling.
 */
export class GeminiLiveSession {
  constructor({
    key,
    model = GEMINI_LIVE_MODEL,
    voice = GEMINI_LIVE_DEFAULT_VOICE,
    systemInstruction = PARAM_LIVE_INSTRUCTION,
    tools = [{ googleSearch: {} }],
    responseModalities = ['AUDIO'],
    includeTranscription = true,
    includeCompression = true,
    WebSocketImpl = globalThis.WebSocket,
    onAudio = () => {},
    onText = () => {},
    onInputTranscript = () => {},
    onOutputTranscript = () => {},
    onTurnComplete = () => {},
    onInterrupted = () => {},
    onToolCall = null,
    onToolCallCancel = () => {},
    onGoAway = () => {},
    onError = () => {},
    onClose = () => {},
    setupTimeoutMs = 12000,
  } = {}) {
    if (!key) throw new Error('Gemini Live requires a Google AI Studio API key.');
    if (!WebSocketImpl) throw new Error('WebSocket is unavailable in this Node runtime (requires Node 22+ or WebSocketImpl).');
    Object.assign(this, {
      key, model, voice, systemInstruction, tools, responseModalities, includeTranscription, includeCompression, WebSocketImpl,
      onAudio, onText, onInputTranscript, onOutputTranscript, onTurnComplete, onInterrupted,
      onToolCall, onToolCallCancel, onGoAway, onError, onClose, setupTimeoutMs,
    });
    this.ws = null;
    this.ready = false;
    this.closed = false;
    this.resumptionHandle = null;
    this._screenTimer = null;
    this._screenBusy = false;
  }

  /** Open the WebSocket and resolve once the server replies with setupComplete. */
  connect() {
    if (this.ws) return Promise.resolve(this);
    const url = `${GEMINI_LIVE_WS_BASE}?key=${encodeURIComponent(this.key)}`;
    return new Promise((resolve, reject) => {
      let settled = false;
      const timer = setTimeout(() => {
        if (settled) return;
        settled = true;
        this.close();
        reject(new Error('Gemini Live setup timed out.'));
      }, this.setupTimeoutMs);

      const ws = new this.WebSocketImpl(url);
      this.ws = ws;

      const onOpen = () => {
        this._sendJson(buildLiveSetup({
          model: this.model,
          voice: this.voice,
          systemInstruction: this.systemInstruction,
          tools: this.tools,
          responseModalities: this.responseModalities,
          sessionResumptionHandle: this.resumptionHandle,
          includeTranscription: this.includeTranscription,
          includeCompression: this.includeCompression,
        }));
      };

      const onMessage = async (ev) => {
        let raw = ev?.data ?? ev;
        if (typeof Blob !== 'undefined' && raw instanceof Blob) raw = await raw.text();
        else if (Buffer.isBuffer(raw) || raw instanceof Uint8Array) raw = Buffer.from(raw).toString('utf8');
        let msg;
        try { msg = JSON.parse(String(raw)); } catch { return; }

        if (msg.setupComplete) {
          this.ready = true;
          if (!settled) { settled = true; clearTimeout(timer); resolve(this); }
          return;
        }
        this._handleServerMessage(msg);
      };

      const onErr = (err) => {
        const error = err instanceof Error ? err : new Error(err?.message ?? 'Gemini Live WebSocket error');
        if (!settled) { settled = true; clearTimeout(timer); reject(error); }
        this.onError(error);
      };

      const onCloseEv = (ev) => {
        this.ready = false;
        this.stopScreenStream();
        if (!settled) {
          settled = true;
          clearTimeout(timer);
          reject(new Error(`Gemini Live closed before setup (${ev?.code ?? 'unknown'}${ev?.reason ? ': ' + ev.reason : ''})`));
        }
        if (!this.closed) {
          this.closed = true;
          this.onClose({ code: ev?.code, reason: ev?.reason });
        }
      };

      if (typeof ws.addEventListener === 'function') {
        ws.addEventListener('open', onOpen);
        ws.addEventListener('message', onMessage);
        ws.addEventListener('error', onErr);
        ws.addEventListener('close', onCloseEv);
      } else if (typeof ws.on === 'function') {
        ws.on('open', onOpen);
        ws.on('message', (data) => onMessage({ data }));
        ws.on('error', onErr);
        ws.on('close', (code, reason) => onCloseEv({ code, reason: String(reason ?? '') }));
      }
    });
  }

  _sendJson(obj) {
    if (!this.ws || this.closed) return false;
    const OPEN = this.ws.OPEN ?? 1;
    if (this.ws.readyState !== OPEN) return false;
    this.ws.send(JSON.stringify(obj));
    return true;
  }

  /** Stream a raw 16-bit little-endian 16 kHz mono PCM microphone chunk. */
  sendAudio(pcmChunk, rate = GEMINI_LIVE_INPUT_RATE) {
    if (!this.ready || !pcmChunk?.length) return false;
    const buf = Buffer.isBuffer(pcmChunk) ? pcmChunk : Buffer.from(pcmChunk);
    return this._sendJson({
      realtimeInput: {
        audio: {
          data: buf.toString('base64'),
          mimeType: `audio/pcm;rate=${rate}`,
        },
      },
    });
  }

  /** Stream a live screen frame (JPEG/PNG Buffer or base64 string) so Param can see the screen in real time. */
  sendScreenFrame(frame, mimeType = 'image/jpeg') {
    if (!this.ready || !frame) return false;
    const data = typeof frame === 'string'
      ? frame.replace(/^data:[^;]+;base64,/, '')
      : Buffer.from(frame).toString('base64');
    if (!data) return false;
    return this._sendJson({
      realtimeInput: {
        video: { data, mimeType },
      },
    });
  }

  /** Send a real-time text message into the active live session. */
  sendText(text) {
    const s = String(text ?? '').trim();
    if (!this.ready || !s) return false;
    return this._sendJson({ realtimeInput: { text: s } });
  }

  /** Send structured clientContent (e.g. a complete text turn). */
  sendClientTurn(text, turnComplete = true) {
    const s = String(text ?? '').trim();
    if (!this.ready || !s) return false;
    return this._sendJson({
      clientContent: {
        turns: [{ role: 'user', parts: [{ text: s }] }],
        turnComplete,
      },
    });
  }

  /** Reply to server toolCall requests with matching function ids. */
  sendToolResponse(functionResponses) {
    if (!this.ready || !Array.isArray(functionResponses) || !functionResponses.length) return false;
    return this._sendJson({ toolResponse: { functionResponses } });
  }

  /**
   * Continuously capture and stream desktop screenshots to Gemini Live (default ~0.67 FPS = every 1.5 s).
   * captureFn: async () => Buffer | string | { data, mimeType } | null
   */
  startScreenStream(captureFn, intervalMs = 1500) {
    this.stopScreenStream();
    if (typeof captureFn !== 'function') return;
    const tick = async () => {
      if (!this.ready || this.closed || this._screenBusy) return;
      this._screenBusy = true;
      try {
        const shot = await captureFn();
        if (!shot) return;
        if (typeof shot === 'object' && !Buffer.isBuffer(shot) && !(shot instanceof Uint8Array) && shot.data) {
          this.sendScreenFrame(shot.data, shot.mimeType ?? 'image/jpeg');
        } else {
          this.sendScreenFrame(shot, 'image/jpeg');
        }
      } catch (e) {
        this.onError(e);
      } finally {
        this._screenBusy = false;
      }
    };
    tick();
    this._screenTimer = setInterval(tick, Math.max(1000, intervalMs));
    this._screenTimer.unref?.();
  }

  stopScreenStream() {
    if (this._screenTimer) {
      clearInterval(this._screenTimer);
      this._screenTimer = null;
    }
  }

  async _handleServerMessage(msg) {
    if (msg.sessionResumptionUpdate?.newHandle) {
      this.resumptionHandle = msg.sessionResumptionUpdate.newHandle;
    }
    if (msg.goAway) {
      this.onGoAway(msg.goAway);
    }
    if (msg.toolCallCancellation?.ids) {
      this.onToolCallCancel(msg.toolCallCancellation.ids);
    }
    if (msg.toolCall?.functionCalls?.length && typeof this.onToolCall === 'function') {
      try {
        const responses = await this.onToolCall(msg.toolCall.functionCalls);
        if (Array.isArray(responses) && responses.length) {
          this.sendToolResponse(responses);
        }
      } catch (e) {
        this.onError(e);
      }
    }
    const sc = msg.serverContent;
    if (!sc) return;
    if (sc.interrupted) this.onInterrupted();
    if (sc.inputTranscription?.text) this.onInputTranscript(sc.inputTranscription.text);
    if (sc.outputTranscription?.text) this.onOutputTranscript(sc.outputTranscription.text);
    const parts = sc.modelTurn?.parts ?? [];
    for (const part of parts) {
      if (part.text) this.onText(part.text);
      const inline = part.inlineData;
      if (inline?.data && String(inline.mimeType ?? '').startsWith('audio/')) {
        const pcm = Buffer.from(inline.data, 'base64');
        if (pcm.length) this.onAudio(pcm);
      }
    }
    if (sc.turnComplete) this.onTurnComplete();
  }

  close() {
    this.stopScreenStream();
    this.ready = false;
    if (this.closed) return;
    this.closed = true;
    try { this.ws?.close(); } catch {}
    this.ws = null;
  }
}

/**
 * Drop-in speaker.mjs Voice adapter powered by Gemini Live WebSocket.
 * Matches GeminiVoice / FishVoice contract: open(), say(text), end(), abort().
 */
export class GeminiLiveVoice {
  constructor({
    key,
    voice = GEMINI_LIVE_DEFAULT_VOICE,
    model = GEMINI_LIVE_MODEL,
    WebSocketImpl = globalThis.WebSocket,
    onAudio,
    onEnd,
    onError,
  }) {
    Object.assign(this, { key, voice, model, WebSocketImpl, onAudio, onEnd, onError });
    this.queue = [];
    this.ended = false;
    this.sent = false;
    this.done = false;
    this.heard = false;
    this.session = null;
  }

  open() {
    try {
      this.session = new GeminiLiveSession({
        key: this.key,
        model: this.model,
        voice: this.voice,
        WebSocketImpl: this.WebSocketImpl,
        systemInstruction: 'Read the user message verbatim in a calm, polite Hindi-JARVIS / Marathi-fluent voice. Do not add extra words.',
        tools: [],
        responseModalities: ['AUDIO'],
        includeTranscription: false,
        includeCompression: false,
        onAudio: (pcm) => {
          if (this.done) return;
          this.heard = true;
          this.onAudio?.(pcm);
        },
        onTurnComplete: () => {
          if (this.done) return;
          if (this.ended) { this.close(); this.onEnd?.(); }
        },
        onClose: ({ code, reason } = {}) => {
          if (this.done) return;
          if (this.heard) { this.close(); this.onEnd?.(); }
          else this._fail(new Error(`Gemini Live closed (${code ?? 'unknown'}${reason ? ': ' + reason : ''})`));
        },
        onError: (err) => this._fail(err),
      });
      this.session.connect()
        .then(() => {
          if (this.done) return;
          const full = this.queue.splice(0).join(' ').trim();
          if (full) { this.sent = true; this.session.sendClientTurn(full, true); }
          else if (this.ended && !this.sent) { this.close(); this.onEnd?.(); }
        })
        .catch((err) => this._fail(err));
    } catch (err) {
      this._fail(err);
    }
    return this;
  }

  say(text) {
    if (this.done) return;
    const s = String(text ?? '').trim();
    if (!s) return;
    if (this.session?.ready) { this.sent = true; this.session.sendClientTurn(s, true); }
    else this.queue.push(s);
  }

  end() {
    if (this.done) return;
    this.ended = true;
    if (this.session?.ready && !this.queue.length && !this.sent) {
      this.close();
      this.onEnd?.();
    }
  }

  abort() { this.close(); }

  close() {
    if (this.done) return;
    this.done = true;
    this.session?.close();
  }

  _fail(err) {
    if (this.done) return;
    this.close();
    err.heard = this.heard;
    this.onError?.(err);
  }
}

/**
 * Transcribe a 16 kHz mono WAV audio clip (base64) using Gemini 2.5 Flash multimodal API.
 * Replaces the 670 MB offline Parakeet/ONNX model with native Marathi, Hindi & English accuracy.
 */
export const GEMINI_STT_MODELS = [
  'gemini-3.5-flash-lite',
  'gemini-2.5-flash-lite',
  'gemini-3.8-flash',
];

export async function geminiTranscribeAudio(wavBase64, {
  key,
  model = GEMINI_STT_MODELS[0],
  fetchImpl = fetch,
} = {}) {
  if (!key) throw new Error('Gemini API key is required for speech transcription.');
  if (!wavBase64) return '';
  const models = [model, ...GEMINI_STT_MODELS.filter((m) => m !== model)];
  let lastErr = null;
  for (const m of models) {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(m)}:generateContent?key=${encodeURIComponent(key)}`;
    try {
      const res = await fetchImpl(url, {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-goog-api-key': key },
        body: JSON.stringify({
          contents: [{
            role: 'user',
            parts: [
              { text: 'Transcribe this spoken audio verbatim in the exact language spoken (Marathi, Hindi, Hinglish, or English). Output ONLY the transcribed words with no extra commentary.' },
              { inlineData: { mimeType: 'audio/wav', data: wavBase64 } },
            ],
          }],
          generationConfig: { temperature: 0 },
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        lastErr = new Error(json?.error?.message ?? `Gemini STT failed on ${m} (${res.status})`);
        if (res.status === 400 || res.status === 401 || res.status === 403) throw lastErr;
        continue;
      }
      const parts = json?.candidates?.[0]?.content?.parts ?? [];
      return parts.map((p) => p.text ?? '').join('').trim();
    } catch (e) {
      lastErr = e;
      if (/API key|API_KEY_INVALID|permission/i.test(String(e?.message ?? ''))) throw e;
    }
  }
  throw lastErr ?? new Error('Gemini speech transcription failed.');
}
