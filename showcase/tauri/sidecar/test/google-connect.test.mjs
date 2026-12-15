import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import {
  GOOGLE_SCOPES,
  createGoogleTools,
  createPkcePair,
  disconnectGoogleAccount,
  getGoogleAccountStatus,
  getValidGoogleToken,
  saveGoogleTokens,
  startGoogleOAuth,
} from '../google-connect.mjs';

function httpGetLocal(url) {
  return new Promise((resolve, reject) => {
    http.get(url, (res) => {
      let body = '';
      res.on('data', (c) => (body += c));
      res.on('end', () => resolve({ status: res.statusCode, body }));
    }).on('error', reject);
  });
}

async function run() {
  const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'param-google-test-'));
  const tokenPath = path.join(tmpDir, 'google-oauth.json');

  const pkce = createPkcePair();
  assert.equal(pkce.method, 'S256');
  assert.ok(pkce.verifier.length >= 43);
  assert.ok(pkce.challenge.length >= 43);

  const fakeFetch = async (url, opts = {}) => {
    const u = String(url);
    if (u.includes('oauth2.googleapis.com/token')) {
      const body = String(opts.body ?? '');
      if (body.includes('grant_type=refresh_token')) {
        return { ok: true, status: 200, json: async () => ({ access_token: 'refreshed-tok', expires_in: 3600 }) };
      }
      return {
        ok: true,
        status: 200,
        json: async () => ({
          access_token: 'initial-tok',
          refresh_token: 'refresh-tok-123',
          expires_in: 3600,
          scope: GOOGLE_SCOPES.join(' '),
        }),
      };
    }
    if (u.includes('userinfo')) {
      return { ok: true, status: 200, json: async () => ({ email: 'user@example.com', name: 'Test User' }) };
    }
    if (u.includes('/drive/v3/files?')) {
      return { ok: true, status: 200, text: async () => JSON.stringify({ files: [{ id: 'f1', name: 'Project Plan', mimeType: 'application/vnd.google-apps.document' }] }) };
    }
    if (u.includes('/drive/v3/files/f1/export')) {
      return { ok: true, status: 200, text: async () => 'Hello from Google Doc!' };
    }
    if (u.includes('/gmail/v1/users/me/messages?')) {
      return { ok: true, status: 200, text: async () => JSON.stringify({ messages: [{ id: 'm1' }] }) };
    }
    if (u.includes('/gmail/v1/users/me/messages/m1')) {
      return {
        ok: true,
        status: 200,
        text: async () => JSON.stringify({
          snippet: 'Meeting confirmed',
          payload: { headers: [{ name: 'From', value: 'alex@example.com' }, { name: 'Subject', value: 'Sync' }, { name: 'Date', value: 'Tue' }] },
        }),
      };
    }
    if (u.includes('/calendar/v3/calendars/primary/events')) {
      return { ok: true, status: 200, text: async () => JSON.stringify({ items: [{ id: 'e1', summary: 'Standup', start: { dateTime: '2026-12-16T10:00:00Z' } }] }) };
    }
    if (u.includes('/youtube/v3/search')) {
      return { ok: true, status: 200, text: async () => JSON.stringify({ items: [{ id: { videoId: 'abc123' }, snippet: { title: 'Param Demo', channelTitle: 'Tech' } }] }) };
    }
    if (u.includes('photospicker.googleapis.com/v1/sessions')) {
      return { ok: true, status: 200, text: async () => JSON.stringify({ id: 'sess-1', pickerUri: 'https://photos.google.com/picker/sess-1' }) };
    }
    return { ok: false, status: 404, text: async () => 'not found' };
  };

  const result = await startGoogleOAuth({
    clientId: 'demo-client-id',
    tokenPath,
    fetchImpl: fakeFetch,
    openBrowser: async (authUrl) => {
      const parsed = new URL(authUrl);
      const redirectUri = parsed.searchParams.get('redirect_uri');
      const state = parsed.searchParams.get('state');
      const cb = await httpGetLocal(`${redirectUri}?code=fake-auth-code&state=${encodeURIComponent(state)}`);
      assert.equal(cb.status, 200);
    },
  });

  assert.equal(result.connected, true);
  assert.equal(result.email, 'user@example.com');
  assert.equal(getGoogleAccountStatus(tokenPath).connected, true);

  saveGoogleTokens({
    access_token: 'old-tok',
    refresh_token: 'refresh-tok-123',
    expires_at: Date.now() - 10_000,
    client_id: 'demo-client-id',
    email: 'user@example.com',
  }, tokenPath);
  const fresh = await getValidGoogleToken({ tokenPath, fetchImpl: fakeFetch });
  assert.equal(fresh, 'refreshed-tok');

  const tools = Object.fromEntries(createGoogleTools({ tokenPath, fetchImpl: fakeFetch }).map((t) => [t.name, t]));
  const files = await tools.google_drive_search.execute({ query: 'Project' });
  assert.equal(files[0].name, 'Project Plan');
  const docText = await tools.google_drive_read.execute({ fileId: 'f1', mimeType: 'application/vnd.google-apps.document' });
  assert.equal(docText, 'Hello from Google Doc!');
  const emails = await tools.google_gmail_list.execute({ query: 'Sync' });
  assert.equal(emails[0].subject, 'Sync');
  const events = await tools.google_calendar_list.execute({ daysAhead: 3 });
  assert.equal(events[0].summary, 'Standup');
  const yt = await tools.google_youtube_search.execute({ query: 'Param' });
  assert.equal(yt[0].url, 'https://www.youtube.com/watch?v=abc123');
  const picker = await tools.google_photos_picker.execute();
  assert.equal(picker.id, 'sess-1');

  assert.equal(disconnectGoogleAccount(tokenPath), true);
  assert.equal(getGoogleAccountStatus(tokenPath).connected, false);

  await fs.rm(tmpDir, { recursive: true, force: true });
  console.log('ALL GOOGLE OAUTH PKCE + DRIVE/GMAIL/CALENDAR/YOUTUBE/PHOTOS TESTS PASSED');
}

run().catch((e) => { console.error(e); process.exit(1); });
