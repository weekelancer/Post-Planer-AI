import { initializeApp, getApps, getApp } from 'firebase/app';
import {
  getAuth,
  signInWithPopup,
  GoogleAuthProvider,
  onAuthStateChanged,
  User,
} from 'firebase/auth';
import firebaseConfig from '../../firebase-applet-config.json';

export const WORKSPACE_SCOPES = [
  'https://www.googleapis.com/auth/drive.file',
  'https://www.googleapis.com/auth/drive.readonly',
  'https://www.googleapis.com/auth/spreadsheets',
  'https://www.googleapis.com/auth/calendar.events',
  'https://www.googleapis.com/auth/documents',
  'https://www.googleapis.com/auth/tasks',
  'https://www.googleapis.com/auth/chat.spaces.readonly',
  'https://www.googleapis.com/auth/chat.messages.create',
  'https://www.googleapis.com/auth/forms.body',
  'https://www.googleapis.com/auth/forms.responses.readonly',
];

const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
const auth = getAuth(app);

const provider = new GoogleAuthProvider();
WORKSPACE_SCOPES.forEach((scope) => provider.addScope(scope));

let isSigningIn = false;
let cachedAccessToken: string | null = null;

export const initWorkspaceAuth = (
  onAuthSuccess?: (user: User, token: string) => void,
  onAuthFailure?: () => void
) => {
  return onAuthStateChanged(auth, (user: User | null) => {
    if (user) {
      if (cachedAccessToken) {
        onAuthSuccess?.(user, cachedAccessToken);
      } else if (!isSigningIn) {
        cachedAccessToken = null;
        onAuthFailure?.();
      }
    } else {
      cachedAccessToken = null;
      onAuthFailure?.();
    }
  });
};

export const signInWithGoogleWorkspace = async (): Promise<{
  user: User;
  accessToken: string;
}> => {
  try {
    isSigningIn = true;
    const result = await signInWithPopup(auth, provider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (!credential?.accessToken) {
      throw new Error('Failed to retrieve Google Workspace access token.');
    }
    cachedAccessToken = credential.accessToken;
    return { user: result.user, accessToken: cachedAccessToken };
  } finally {
    isSigningIn = false;
  }
};

export const getWorkspaceAccessToken = (): string | null => cachedAccessToken;

export const signOutWorkspace = async (): Promise<void> => {
  await auth.signOut();
  cachedAccessToken = null;
};

async function parseWorkspaceJson(res: Response): Promise<Record<string, any> | null> {
  const text = await res.text();
  if (!text) return null;
  try {
    return JSON.parse(text) as Record<string, any>;
  } catch {
    return null;
  }
}

// Workspace API helpers using in-memory Bearer token
async function workspaceFetch<T>(url: string, options: RequestInit = {}): Promise<T> {
  if (!cachedAccessToken) {
    throw new Error('Google Workspace sign-in is required.');
  }
  const res = await fetch(url, {
    ...options,
    headers: {
      Authorization: `Bearer ${cachedAccessToken}`,
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
  });
  const data = await parseWorkspaceJson(res);
  if (!res.ok) {
    const msg =
      data?.error?.message ||
      data?.message ||
      `Google API error (${res.status})`;
    throw new Error(msg);
  }
  return (data ?? {}) as T;
}

export interface DriveFileItem {
  id: string;
  name: string;
  mimeType: string;
  thumbnailLink?: string;
  webViewLink?: string;
}

export async function listDriveFiles(): Promise<DriveFileItem[]> {
  const q = encodeURIComponent(
    "trashed = false and (mimeType contains 'image/' or mimeType contains 'video/' or mimeType = 'application/vnd.google-apps.document' or mimeType = 'application/vnd.google-apps.spreadsheet' or mimeType = 'application/vnd.google-apps.form')"
  );
  const fields = encodeURIComponent('files(id,name,mimeType,thumbnailLink,webViewLink)');
  const data = await workspaceFetch<{ files?: DriveFileItem[] }>(
    `https://www.googleapis.com/drive/v3/files?pageSize=20&q=${q}&fields=${fields}`
  );
  return data.files || [];
}

export async function savePostSummaryToDrive(
  title: string,
  content: string
): Promise<{ id: string; name: string }> {
  if (!cachedAccessToken) {
    throw new Error('Google Workspace sign-in is required.');
  }
  const metadata = {
    name: `${title}.txt`,
    mimeType: 'text/plain',
  };
  const boundary = 'pulsecraft_boundary_9281';
  const body =
    `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n` +
    JSON.stringify(metadata) +
    `\r\n--${boundary}\r\nContent-Type: text/plain\r\n\r\n` +
    content +
    `\r\n--${boundary}--`;

  const res = await fetch(
    'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart',
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${cachedAccessToken}`,
        'Content-Type': `multipart/related; boundary=${boundary}`,
      },
      body,
    }
  );
  const data = await parseWorkspaceJson(res);
  if (!res.ok) {
    throw new Error(data?.error?.message || `Failed to save file to Drive (${res.status}).`);
  }
  return (data ?? { id: '', name: `${title}.txt` }) as { id: string; name: string };
}

export async function readGoogleDocText(documentId: string): Promise<{ title: string; text: string }> {
  const safeId = encodeURIComponent(documentId.trim());
  const doc = await workspaceFetch<{
    title?: string;
    body?: { content?: Array<{ paragraph?: { elements?: Array<{ textRun?: { content?: string } }> } }> };
  }>(`https://docs.googleapis.com/v1/documents/${safeId}`);

  const lines: string[] = [];
  for (const block of doc.body?.content || []) {
    if (block.paragraph?.elements) {
      const pText = block.paragraph.elements
        .map((el) => el.textRun?.content || '')
        .join('');
      if (pText.trim()) lines.push(pText.trim());
    }
  }
  return { title: doc.title || 'Untitled Brief', text: lines.join('\n\n') };
}

export async function createGoogleDocBrief(title: string, bodyText: string): Promise<{ documentId: string }> {
  const created = await workspaceFetch<{ documentId: string }>(
    'https://docs.googleapis.com/v1/documents',
    {
      method: 'POST',
      body: JSON.stringify({ title }),
    }
  );
  await workspaceFetch(
    `https://docs.googleapis.com/v1/documents/${encodeURIComponent(created.documentId)}:batchUpdate`,
    {
      method: 'POST',
      body: JSON.stringify({
        requests: [{ insertText: { location: { index: 1 }, text: bodyText } }],
      }),
    }
  );
  return created;
}

export async function exportCampaignToGoogleSheet(
  title: string,
  rows: string[][]
): Promise<{ spreadsheetId: string; spreadsheetUrl: string }> {
  const created = await workspaceFetch<{
    spreadsheetId: string;
    spreadsheetUrl: string;
    sheets?: Array<{ properties?: { title?: string } }>;
  }>('https://sheets.googleapis.com/v4/spreadsheets', {
    method: 'POST',
    body: JSON.stringify({
      properties: { title },
    }),
  });

  const firstSheetTitle = created.sheets?.[0]?.properties?.title || 'Sheet1';
  const range = encodeURIComponent(`${firstSheetTitle}!A1`);
  await workspaceFetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
      created.spreadsheetId
    )}/values/${range}?valueInputOption=USER_ENTERED`,
    {
      method: 'PUT',
      body: JSON.stringify({ values: rows }),
    }
  );
  return {
    spreadsheetId: created.spreadsheetId,
    spreadsheetUrl: created.spreadsheetUrl,
  };
}

export async function listCalendarEvents(): Promise<
  Array<{ id: string; summary?: string; start?: { dateTime?: string; date?: string } }>
> {
  const timeMin = encodeURIComponent(new Date().toISOString());
  const data = await workspaceFetch<{
    items?: Array<{ id: string; summary?: string; start?: { dateTime?: string; date?: string } }>;
  }>(
    `https://www.googleapis.com/calendar/v3/calendars/primary/events?maxResults=10&singleEvents=true&orderBy=startTime&timeMin=${timeMin}`
  );
  return data.items || [];
}

export async function createCalendarPostEvent(params: {
  summary: string;
  description: string;
  startIso: string;
}): Promise<{ id: string; htmlLink?: string }> {
  const parsed = new Date(params.startIso);
  const start = Number.isNaN(parsed.getTime()) ? new Date() : parsed;
  const end = new Date(start.getTime() + 30 * 60 * 1000);
  return workspaceFetch('https://www.googleapis.com/calendar/v3/calendars/primary/events', {
    method: 'POST',
    body: JSON.stringify({
      summary: params.summary,
      description: params.description,
      start: { dateTime: start.toISOString() },
      end: { dateTime: end.toISOString() },
    }),
  });
}

export async function listTaskLists(): Promise<Array<{ id: string; title: string }>> {
  const data = await workspaceFetch<{ items?: Array<{ id: string; title: string }> }>(
    'https://tasks.googleapis.com/tasks/v1/users/@me/lists'
  );
  return data.items || [];
}

export async function createCampaignTask(
  taskListId: string,
  title: string,
  notes: string,
  dueIso?: string
): Promise<{ id: string; title: string }> {
  const safeList = encodeURIComponent(taskListId);
  const parsedDue = dueIso ? new Date(dueIso) : null;
  const validDueIso =
    parsedDue && !Number.isNaN(parsedDue.getTime()) ? parsedDue.toISOString() : undefined;
  return workspaceFetch(`https://tasks.googleapis.com/tasks/v1/lists/${safeList}/tasks`, {
    method: 'POST',
    body: JSON.stringify({
      title,
      notes,
      ...(validDueIso ? { due: validDueIso } : {}),
    }),
  });
}

export async function listChatSpaces(): Promise<Array<{ name: string; displayName?: string }>> {
  const data = await workspaceFetch<{ spaces?: Array<{ name: string; displayName?: string }> }>(
    'https://chat.googleapis.com/v1/spaces'
  );
  return data.spaces || [];
}

export async function sendChatApprovalMessage(
  spaceName: string,
  text: string
): Promise<{ name: string }> {
  const cleanSpace = spaceName.startsWith('spaces/') ? spaceName : `spaces/${spaceName}`;
  return workspaceFetch(`https://chat.googleapis.com/v1/${cleanSpace}/messages`, {
    method: 'POST',
    body: JSON.stringify({ text }),
  });
}

export async function getGoogleFormSummary(formId: string): Promise<{
  formId: string;
  title: string;
  questionCount: number;
  responseCount: number;
  questions: string[];
}> {
  const safeId = encodeURIComponent(formId.trim());
  const form = await workspaceFetch<{
    formId: string;
    info?: { title?: string };
    items?: Array<{ title?: string }>;
  }>(`https://forms.googleapis.com/v1/forms/${safeId}`);

  const responses = await workspaceFetch<{ responses?: Array<unknown> }>(
    `https://forms.googleapis.com/v1/forms/${safeId}/responses`
  );

  const questions = (form.items || []).map((i) => i.title || 'Untitled Question');
  return {
    formId: form.formId,
    title: form.info?.title || 'Campaign Form',
    questionCount: questions.length,
    responseCount: responses.responses?.length || 0,
    questions,
  };
}

export async function createPollGoogleForm(
  title: string,
  question: string,
  options: string[]
): Promise<{ formId: string; responderUri: string }> {
  const created = await workspaceFetch<{ formId: string; responderUri: string }>(
    'https://forms.googleapis.com/v1/forms',
    {
      method: 'POST',
      body: JSON.stringify({
        info: { title },
      }),
    }
  );
  await workspaceFetch(
    `https://forms.googleapis.com/v1/forms/${encodeURIComponent(created.formId)}:batchUpdate`,
    {
      method: 'POST',
      body: JSON.stringify({
        requests: [
          {
            createItem: {
              item: {
                title: question,
                questionItem: {
                  question: {
                    required: true,
                    choiceQuestion: {
                      type: 'RADIO',
                      options: options.map((v) => ({ value: v })),
                    },
                  },
                },
              },
              location: { index: 0 },
            },
          },
        ],
      }),
    }
  );
  return created;
}
