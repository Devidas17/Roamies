// One-Click Google Account OAuth 2.0 (PKCE) + Google Workspace / YouTube / Photos Picker tools for Param.
// Zero external dependencies: uses Node's built-in crypto, http, fs, and fetch.
import { createHash, randomBytes } from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';

export const GOOGLE_AUTH_URL = 'https://accounts.google.com/o/oauth2/v2/auth';
export const GOOGLE_TOKEN_URL = 'https://oauth2.googleapis.com/token';
export const GOOGLE_USERINFO_URL = 'https://www.googleapis.com/oauth2/v3/userinfo';

export const GOOGLE_SCOPES = [
  'openid',
  'email',
  'profile',
  'https://www.googleapis.com/auth/drive.readonly',
  'https://www.googleapis.com/auth/gmail.readonly',
  'https://www.googleapis.com/auth/calendar.events',
  'https://www.googleapis.com/auth/tasks',
  'https://www.googleapis.com/auth/youtube.readonly',
  'https://www.googleapis.com/auth/photospicker.mediaitems.readonly',
];

export const DEFAULT_TOKEN_PATH = path.join(os.homedir(), '.gg', 'google-oauth.json');

const b64url = (buf) => Buffer.from(buf).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

export function createPkcePair() {
  const verifier = b64url(randomBytes(32));
  const challenge = b64url(createHash('sha256').update(verifier).digest());
  return { verifier, challenge, method: 'S256' };
}

export function loadGoogleTokens(tokenPath = DEFAULT_TOKEN_PATH) {
  try {
    const raw = fs.readFileSync(tokenPath, 'utf8');
    const data = JSON.parse(raw);
    return data && typeof data === 'object' ? data : null;
  } catch {
    return null;
  }
}

export function saveGoogleTokens(data, tokenPath = DEFAULT_TOKEN_PATH) {
  fs.mkdirSync(path.dirname(tokenPath), { recursive: true, mode: 0o700 });
  const tmp = `${tokenPath}.${process.pid}.${randomBytes(3).toString('hex')}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(data, null, 2) + '\n', { mode: 0o600 });
  fs.renameSync(tmp, tokenPath);
  return data;
}

export function disconnectGoogleAccount(tokenPath = DEFAULT_TOKEN_PATH) {
  try { fs.unlinkSync(tokenPath); return true; } catch { return false; }
}

export function getGoogleAccountStatus(tokenPath = DEFAULT_TOKEN_PATH) {
  const t = loadGoogleTokens(tokenPath);
  if (!t?.access_token && !t?.refresh_token) return { connected: false, email: null, scopes: [] };
  return {
    connected: true,
    email: t.email ?? null,
    name: t.name ?? null,
    scopes: String(t.scope ?? '').split(/\s+/).filter(Boolean),
    expiresAt: t.expires_at ?? null,
  };
}

export function buildGoogleAuthUrl({ clientId, redirectUri, state, challenge, scopes = GOOGLE_SCOPES }) {
  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    response_type: 'code',
    scope: scopes.join(' '),
    access_type: 'offline',
    prompt: 'consent',
    state,
    code_challenge: challenge,
    code_challenge_method: 'S256',
  });
  return `${GOOGLE_AUTH_URL}?${params.toString()}`;
}

export async function exchangeCodeForTokens({ code, clientId, clientSecret = '', redirectUri, verifier, fetchImpl = fetch }) {
  const body = new URLSearchParams({
    code,
    client_id: clientId,
    redirect_uri: redirectUri,
    grant_type: 'authorization_code',
    code_verifier: verifier,
    ...(clientSecret ? { client_secret: clientSecret } : {}),
  });
  const res = await fetchImpl(GOOGLE_TOKEN_URL, {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: body.toString(),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok || !json.access_token) {
    throw new Error(`Google OAuth token exchange failed: ${json.error_description ?? json.error ?? res.status}`);
  }
  const expires_at = Date.now() + Math.max(60, Number(json.expires_in ?? 3600)) * 1000;
  let profile = {};
  try {
    const pRes = await fetchImpl(GOOGLE_USERINFO_URL, { headers: { authorization: `Bearer ${json.access_token}` } });
    if (pRes.ok) profile = await pRes.json();
  } catch {}
  return {
    access_token: json.access_token,
    refresh_token: json.refresh_token ?? null,
    scope: json.scope ?? '',
    token_type: json.token_type ?? 'Bearer',
    expires_at,
    email: profile.email ?? null,
    name: profile.name ?? null,
    client_id: clientId,
    ...(clientSecret ? { client_secret: clientSecret } : {}),
  };
}

export async function refreshGoogleAccessToken(stored, { fetchImpl = fetch, tokenPath = DEFAULT_TOKEN_PATH } = {}) {
  if (!stored?.refresh_token) throw new Error('Google account has no refresh_token; please sign in again.');
  const clientId = stored.client_id ?? process.env.GOOGLE_OAUTH_CLIENT_ID;
  const clientSecret = stored.client_secret ?? process.env.GOOGLE_OAUTH_CLIENT_SECRET ?? '';
  if (!clientId) throw new Error('Missing GOOGLE_OAUTH_CLIENT_ID to refresh Google token.');
  const body = new URLSearchParams({
    client_id: clientId,
    refresh_token: stored.refresh_token,
    grant_type: 'refresh_token',
    ...(clientSecret ? { client_secret: clientSecret } : {}),
  });
  const res = await fetchImpl(GOOGLE_TOKEN_URL, {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: body.toString(),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok || !json.access_token) {
    throw new Error(`Google token refresh failed: ${json.error_description ?? json.error ?? res.status}`);
  }
  const updated = {
    ...stored,
    access_token: json.access_token,
    expires_at: Date.now() + Math.max(60, Number(json.expires_in ?? 3600)) * 1000,
    ...(json.scope ? { scope: json.scope } : {}),
  };
  saveGoogleTokens(updated, tokenPath);
  return updated;
}

/** Returns a fresh access_token, refreshing automatically if within 2 minutes of expiry. */
export async function getValidGoogleToken({ tokenPath = DEFAULT_TOKEN_PATH, fetchImpl = fetch } = {}) {
  const stored = loadGoogleTokens(tokenPath);
  if (!stored) throw new Error('Google account is not connected yet. Connect it first.');
  if (stored.access_token && stored.expires_at && Date.now() < stored.expires_at - 120_000) {
    return stored.access_token;
  }
  const refreshed = await refreshGoogleAccessToken(stored, { fetchImpl, tokenPath });
  return refreshed.access_token;
}

/**
 * Starts a local loopback OAuth 2.0 PKCE server, opens Google's permission consent page,
 * saves the tokens on callback, and returns { email, name, scopes }.
 */
export async function startGoogleOAuth({
  clientId = process.env.GOOGLE_OAUTH_CLIENT_ID,
  clientSecret = process.env.GOOGLE_OAUTH_CLIENT_SECRET ?? '',
  scopes = GOOGLE_SCOPES,
  openBrowser = null,
  tokenPath = DEFAULT_TOKEN_PATH,
  timeoutMs = 180_000,
  fetchImpl = fetch,
} = {}) {
  if (!clientId) {
    throw new Error('GOOGLE_OAUTH_CLIENT_ID is not set. Follow GOOGLE_SETUP.md to create a free Desktop OAuth Client ID.');
  }
  const pkce = createPkcePair();
  const state = b64url(randomBytes(16));

  return new Promise((resolve, reject) => {
    let done = false;
    const finish = (err, val) => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      try { server.close(); } catch {}
      if (err) reject(err);
      else resolve(val);
    };

    const server = http.createServer(async (req, res) => {
      const u = new URL(req.url ?? '/', 'http://127.0.0.1');
      if (u.pathname !== '/oauth2callback') {
        res.writeHead(404);
        res.end('Not found');
        return;
      }
      const errParam = u.searchParams.get('error');
      const code = u.searchParams.get('code');
      const gotState = u.searchParams.get('state');
      if (errParam) {
        res.writeHead(400, { 'content-type': 'text/html; charset=utf-8' });
        res.end('<h2>Google sign-in cancelled.</h2><p>You can close this tab.</p>');
        return finish(new Error(`Google OAuth denied: ${errParam}`));
      }
      if (!code || gotState !== state) {
        res.writeHead(400, { 'content-type': 'text/html; charset=utf-8' });
        res.end('<h2>Invalid OAuth state.</h2>');
        return finish(new Error('Google OAuth state mismatch.'));
      }
      try {
        const port = server.address().port;
        const redirectUri = `http://127.0.0.1:${port}/oauth2callback`;
        const tokens = await exchangeCodeForTokens({ code, clientId, clientSecret, redirectUri, verifier: pkce.verifier, fetchImpl });
        saveGoogleTokens(tokens, tokenPath);
        res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
        res.end('<h2>परम (Param) तुमच्या Google अकाउंटशी यशस्वीरीत्या कनेक्ट झाला आहे!</h2><p>You can close this tab now.</p>');
        finish(null, { connected: true, email: tokens.email, name: tokens.name, scopes: tokens.scope.split(/\s+/).filter(Boolean) });
      } catch (e) {
        res.writeHead(500, { 'content-type': 'text/html; charset=utf-8' });
        res.end(`<h2>Connection failed</h2><p>${String(e.message)}</p>`);
        finish(e);
      }
    });

    const timer = setTimeout(() => finish(new Error('Google sign-in timed out.')), timeoutMs);
    timer.unref?.();

    server.listen(0, '127.0.0.1', () => {
      const port = server.address().port;
      const redirectUri = `http://127.0.0.1:${port}/oauth2callback`;
      const authUrl = buildGoogleAuthUrl({ clientId, redirectUri, state, challenge: pkce.challenge, scopes });
      if (typeof openBrowser === 'function') {
        Promise.resolve(openBrowser(authUrl)).catch((e) => finish(e));
      }
    });
  });
}

// ---------- Google Ecosystem API Helpers ----------

async function gFetch(url, { tokenPath = DEFAULT_TOKEN_PATH, fetchImpl = fetch, method = 'GET', body = null } = {}) {
  const token = await getValidGoogleToken({ tokenPath, fetchImpl });
  const res = await fetchImpl(url, {
    method,
    headers: {
      authorization: `Bearer ${token}`,
      ...(body ? { 'content-type': 'application/json' } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`Google API error (${res.status}): ${text.slice(0, 240)}`);
  try { return JSON.parse(text); } catch { return text; }
}

export async function googleDriveSearch(query, { maxResults = 10, tokenPath = DEFAULT_TOKEN_PATH, fetchImpl = fetch } = {}) {
  const safeQ = String(query ?? '').replace(/'/g, "\\'");
  const q = safeQ ? `name contains '${safeQ}' and trashed = false` : 'trashed = false';
  const params = new URLSearchParams({
    q,
    pageSize: String(Math.min(25, Math.max(1, maxResults))),
    fields: 'files(id,name,mimeType,modifiedTime,webViewLink)',
    orderBy: 'modifiedTime desc',
  });
  const data = await gFetch(`https://www.googleapis.com/drive/v3/files?${params}`, { tokenPath, fetchImpl });
  return data.files ?? [];
}

export async function googleDriveReadText(fileId, { mimeType = '', tokenPath = DEFAULT_TOKEN_PATH, fetchImpl = fetch } = {}) {
  const isGoogleDoc = mimeType.startsWith('application/vnd.google-apps.');
  const url = isGoogleDoc
    ? `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}/export?mimeType=text/plain`
    : `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}?alt=media`;
  const text = await gFetch(url, { tokenPath, fetchImpl });
  return typeof text === 'string' ? text.slice(0, 12000) : JSON.stringify(text).slice(0, 12000);
}

export async function googleGmailList(query = '', { maxResults = 8, tokenPath = DEFAULT_TOKEN_PATH, fetchImpl = fetch } = {}) {
  const params = new URLSearchParams({ maxResults: String(Math.min(20, Math.max(1, maxResults))), ...(query ? { q: query } : {}) });
  const list = await gFetch(`https://gmail.googleapis.com/gmail/v1/users/me/messages?${params}`, { tokenPath, fetchImpl });
  const msgs = list.messages ?? [];
  const out = [];
  for (const m of msgs.slice(0, maxResults)) {
    const d = await gFetch(
      `https://gmail.googleapis.com/gmail/v1/users/me/messages/${encodeURIComponent(m.id)}?format=metadata&metadataHeaders=From&metadataHeaders=Subject&metadataHeaders=Date`,
      { tokenPath, fetchImpl },
    );
    const hdr = (n) => d.payload?.headers?.find((h) => h.name.toLowerCase() === n)?.value ?? '';
    out.push({ id: m.id, from: hdr('from'), subject: hdr('subject'), date: hdr('date'), snippet: d.snippet ?? '' });
  }
  return out;
}

export async function googleCalendarList({ daysAhead = 7, maxResults = 15, tokenPath = DEFAULT_TOKEN_PATH, fetchImpl = fetch } = {}) {
  const now = new Date();
  const end = new Date(now.getTime() + Math.max(1, daysAhead) * 86_400_000);
  const params = new URLSearchParams({
    timeMin: now.toISOString(),
    timeMax: end.toISOString(),
    singleEvents: 'true',
    orderBy: 'startTime',
    maxResults: String(Math.min(50, Math.max(1, maxResults))),
  });
  const data = await gFetch(`https://www.googleapis.com/calendar/v3/calendars/primary/events?${params}`, { tokenPath, fetchImpl });
  return (data.items ?? []).map((e) => ({
    id: e.id,
    summary: e.summary ?? '(No title)',
    start: e.start?.dateTime ?? e.start?.date ?? '',
    end: e.end?.dateTime ?? e.end?.date ?? '',
    htmlLink: e.htmlLink ?? '',
  }));
}

export async function googleCalendarCreate({ summary, startIso, endIso, description = '', tokenPath = DEFAULT_TOKEN_PATH, fetchImpl = fetch }) {
  return gFetch('https://www.googleapis.com/calendar/v3/calendars/primary/events', {
    method: 'POST',
    tokenPath,
    fetchImpl,
    body: {
      summary,
      description,
      start: { dateTime: startIso },
      end: { dateTime: endIso },
    },
  });
}

export async function googleYouTubeSearch(query, { maxResults = 8, tokenPath = DEFAULT_TOKEN_PATH, fetchImpl = fetch } = {}) {
  const params = new URLSearchParams({
    part: 'snippet',
    type: 'video',
    q: String(query ?? ''),
    maxResults: String(Math.min(20, Math.max(1, maxResults))),
  });
  const data = await gFetch(`https://www.googleapis.com/youtube/v3/search?${params}`, { tokenPath, fetchImpl });
  return (data.items ?? []).map((item) => ({
    videoId: item.id?.videoId ?? '',
    title: item.snippet?.title ?? '',
    channel: item.snippet?.channelTitle ?? '',
    publishedAt: item.snippet?.publishedAt ?? '',
    url: item.id?.videoId ? `https://www.youtube.com/watch?v=${item.id.videoId}` : '',
  }));
}

export async function googlePhotosCreatePickerSession({ tokenPath = DEFAULT_TOKEN_PATH, fetchImpl = fetch } = {}) {
  return gFetch('https://photospicker.googleapis.com/v1/sessions', {
    method: 'POST',
    tokenPath,
    fetchImpl,
    body: {},
  });
}

/** Ready-to-wire Param tool registry for Google Drive, Gmail, Calendar, YouTube & Photos Picker. */
export function createGoogleTools({ tokenPath = DEFAULT_TOKEN_PATH, fetchImpl = fetch, openBrowser = null } = {}) {
  return [
    {
      name: 'google_account_status',
      description: 'Check if the user Google account is connected to Param and which Google services are authorized.',
      execute: async () => getGoogleAccountStatus(tokenPath),
    },
    {
      name: 'google_connect',
      description: 'Open Google Sign-In in the browser so the user can grant one-click permission for Drive, Gmail, Calendar, YouTube, and Photos Picker.',
      execute: async () => startGoogleOAuth({ openBrowser, tokenPath, fetchImpl }),
    },
    {
      name: 'google_drive_search',
      description: 'Search files and documents in the user Google Drive by name.',
      execute: async ({ query = '', maxResults = 10 } = {}) => googleDriveSearch(query, { maxResults, tokenPath, fetchImpl }),
    },
    {
      name: 'google_drive_read',
      description: 'Read text content from a Google Drive file or Google Doc by fileId.',
      execute: async ({ fileId, mimeType = '' }) => googleDriveReadText(fileId, { mimeType, tokenPath, fetchImpl }),
    },
    {
      name: 'google_gmail_list',
      description: 'Search or list recent emails from the user Gmail inbox.',
      execute: async ({ query = '', maxResults = 8 } = {}) => googleGmailList(query, { maxResults, tokenPath, fetchImpl }),
    },
    {
      name: 'google_calendar_list',
      description: 'List upcoming events from the user primary Google Calendar.',
      execute: async ({ daysAhead = 7, maxResults = 15 } = {}) => googleCalendarList({ daysAhead, maxResults, tokenPath, fetchImpl }),
    },
    {
      name: 'google_youtube_search',
      description: 'Search YouTube videos using the connected Google account.',
      execute: async ({ query, maxResults = 8 }) => googleYouTubeSearch(query, { maxResults, tokenPath, fetchImpl }),
    },
    {
      name: 'google_photos_picker',
      description: 'Start a Google Photos Picker session so the user can select photos to share with Param.',
      execute: async () => googlePhotosCreatePickerSession({ tokenPath, fetchImpl }),
    },
  ];
}
