const CONFIG_FILENAME = 'dzoverlay-config.json';

export interface GoogleUserProfile {
  name: string;
  email: string;
  picture: string;
  sub: string;
}

export async function fetchGoogleUserProfile(accessToken: string): Promise<GoogleUserProfile> {
  const res = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!res.ok) {
    throw new Error('Failed to fetch Google user profile');
  }
  const data = await res.json();
  return {
    name: data.name || 'Google User',
    email: data.email || '',
    picture: data.picture || '',
    sub: data.sub || '',
  };
}

async function findConfigFileId(accessToken: string): Promise<string | null> {
  const q = encodeURIComponent(`name='${CONFIG_FILENAME}' and trashed=false`);
  const res = await fetch(
    `https://www.googleapis.com/drive/v3/files?spaces=appDataFolder&q=${q}&fields=files(id,name,modifiedTime)`,
    {
      headers: { Authorization: `Bearer ${accessToken}` },
    }
  );
  if (!res.ok) {
    throw new Error('Failed to query Google Drive appDataFolder');
  }
  const data = await res.json();
  return data.files?.[0]?.id ?? null;
}

export async function loadConfigFromGoogleDrive(accessToken: string): Promise<string | null> {
  const fileId = await findConfigFileId(accessToken);
  if (!fileId) return null;

  const res = await fetch(`https://www.googleapis.com/drive/v3/files/${fileId}?alt=media`, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!res.ok) {
    throw new Error('Failed to download config from Google Drive');
  }
  return await res.text();
}

export async function saveConfigToGoogleDrive(
  accessToken: string,
  jsonContent: string
): Promise<void> {
  const existingId = await findConfigFileId(accessToken);

  const metadata = existingId
    ? { name: CONFIG_FILENAME }
    : { name: CONFIG_FILENAME, parents: ['appDataFolder'] };

  const boundary = 'dzoverlay_sync_boundary_' + Date.now();
  const body =
    `--${boundary}\r\n` +
    `Content-Type: application/json; charset=UTF-8\r\n\r\n` +
    `${JSON.stringify(metadata)}\r\n` +
    `--${boundary}\r\n` +
    `Content-Type: application/json; charset=UTF-8\r\n\r\n` +
    `${jsonContent}\r\n` +
    `--${boundary}--`;

  const url = existingId
    ? `https://www.googleapis.com/upload/drive/v3/files/${existingId}?uploadType=multipart`
    : 'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart';

  const res = await fetch(url, {
    method: existingId ? 'PATCH' : 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': `multipart/related; boundary=${boundary}`,
    },
    body,
  });

  if (!res.ok) {
    throw new Error('Failed to save config to Google Drive');
  }
}
