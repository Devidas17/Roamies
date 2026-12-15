// Native Param tools for Roamies's tool registry:
//  - One-Click Google Ecosystem (Drive, Gmail, Calendar, YouTube, Photos Picker)
//  - Google Antigravity IDE launcher
//  - OpenCode CLI delegation
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import {
  getGoogleAccountStatus,
  googleCalendarList,
  googleDriveReadText,
  googleDriveSearch,
  googleGmailList,
  googlePhotosCreatePickerSession,
  googleYouTubeSearch,
  startGoogleOAuth,
} from './google-connect.mjs';

const execFileAsync = promisify(execFile);

export function createParamTools({ openUrl, z, workdir = process.cwd() }) {
  const fmt = (val) => (typeof val === 'string' ? val : JSON.stringify(val, null, 2));

  return [
    {
      name: 'google_account_status',
      description: 'Check if the user Google account is connected to Param and which Google services (Drive, Gmail, Calendar, YouTube, Photos) are authorized.',
      parameters: z.object({}),
      execute: async () => fmt(getGoogleAccountStatus()),
    },
    {
      name: 'google_connect',
      description: 'Start one-click Google OAuth 2.0 PKCE sign-in in the browser so the user can authorize Drive, Gmail, Calendar, YouTube, and Photos Picker.',
      parameters: z.object({}),
      execute: async () => fmt(await startGoogleOAuth({ openBrowser: openUrl })),
    },
    {
      name: 'google_drive_search',
      description: 'Search files and Google Docs in the user Google Drive by name.',
      parameters: z.object({ query: z.string().default(''), maxResults: z.number().int().min(1).max(25).optional() }),
      execute: async ({ query = '', maxResults = 10 }) => fmt(await googleDriveSearch(query, { maxResults })),
    },
    {
      name: 'google_drive_read',
      description: 'Read text content from a Google Drive file or Google Doc by fileId.',
      parameters: z.object({ fileId: z.string().min(1), mimeType: z.string().optional() }),
      execute: async ({ fileId, mimeType = '' }) => await googleDriveReadText(fileId, { mimeType }),
    },
    {
      name: 'google_gmail_list',
      description: 'Search or list recent emails from the user Gmail inbox.',
      parameters: z.object({ query: z.string().optional(), maxResults: z.number().int().min(1).max(20).optional() }),
      execute: async ({ query = '', maxResults = 8 }) => fmt(await googleGmailList(query, { maxResults })),
    },
    {
      name: 'google_calendar_list',
      description: 'List upcoming events from the user primary Google Calendar.',
      parameters: z.object({ daysAhead: z.number().int().min(1).max(60).optional(), maxResults: z.number().int().min(1).max(50).optional() }),
      execute: async ({ daysAhead = 7, maxResults = 15 }) => fmt(await googleCalendarList({ daysAhead, maxResults })),
    },
    {
      name: 'google_youtube_search',
      description: 'Search YouTube videos using the connected Google account.',
      parameters: z.object({ query: z.string().min(1), maxResults: z.number().int().min(1).max(20).optional() }),
      execute: async ({ query, maxResults = 8 }) => fmt(await googleYouTubeSearch(query, { maxResults })),
    },
    {
      name: 'google_photos_picker',
      description: 'Create a Google Photos Picker session and return the pickerUri so the user can safely pick photos to share with Param.',
      parameters: z.object({}),
      execute: async () => {
        const session = await googlePhotosCreatePickerSession();
        if (session?.pickerUri && typeof openUrl === 'function') openUrl(session.pickerUri);
        return fmt(session);
      },
    },
    {
      name: 'open_in_antigravity',
      description: 'Open a project folder or file in Google Antigravity IDE.',
      parameters: z.object({ targetPath: z.string().min(1).describe('Absolute or relative folder/file path to open in Antigravity') }),
      execute: async ({ targetPath }) => {
        const bin = process.platform === 'win32' ? 'antigravity.cmd' : 'antigravity';
        try {
          await execFileAsync(bin, [targetPath], { cwd: workdir, timeout: 15_000, shell: process.platform === 'win32' });
          return `Opened ${targetPath} in Google Antigravity.`;
        } catch (err) {
          throw new Error(`Could not launch Antigravity CLI (${err.message}). Make sure Google Antigravity is installed and 'antigravity' is in PATH.`);
        }
      },
    },
    {
      name: 'run_opencode',
      description: 'Run a coding prompt via the local OpenCode CLI inside a target project directory.',
      parameters: z.object({
        prompt: z.string().min(1).max(4000),
        cwd: z.string().optional(),
      }),
      execute: async ({ prompt, cwd }) => {
        const bin = process.platform === 'win32' ? 'opencode.cmd' : 'opencode';
        try {
          const { stdout, stderr } = await execFileAsync(bin, ['run', prompt], {
            cwd: cwd || workdir,
            timeout: 120_000,
            maxBuffer: 4 * 1024 * 1024,
            shell: process.platform === 'win32',
          });
          return (stdout || stderr || 'OpenCode finished with no output.').slice(0, 12000);
        } catch (err) {
          throw new Error(`OpenCode CLI failed (${err.message}). Install OpenCode or configure your OpenCode API key in Param Model → Accounts.`);
        }
      },
    },
  ];
}
