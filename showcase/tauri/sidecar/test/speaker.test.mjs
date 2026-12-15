import assert from 'node:assert/strict';
import { PROVIDERS, createSpeaker } from '../speaker.mjs';

assert.ok(PROVIDERS.gemini_live, 'gemini_live provider must be registered');
assert.ok(PROVIDERS.gemini, 'gemini provider must be registered');
assert.equal(PROVIDERS.fish, undefined, 'fish audio must be removed in Param Advanced Lite');

const events = [];
const sp = createSpeaker({ emit: (e) => events.push(e) });
assert.equal(sp.provider, 'gemini_live');
assert.equal(typeof sp.start, 'function');
assert.equal(typeof sp.stop, 'function');
console.log('speaker tests (Param Gemini-only): passed');
