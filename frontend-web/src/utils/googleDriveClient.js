/**
 * Google Drive integration via Google Identity Services (GIS) OAuth2 Token Client + Drive REST API v3.
 * Reuses the existing VITE_GOOGLE_CLIENT_ID and https://accounts.google.com/gsi/client already loaded in index.html.
 */

const DRIVE_SCOPE = 'https://www.googleapis.com/auth/drive.readonly';
const SUPPORTED_MIME_QUERY = [
  "mimeType='application/vnd.google-apps.folder'",
  "mimeType='application/vnd.google-apps.document'",
  "mimeType='application/vnd.google-apps.presentation'",
  "mimeType='application/pdf'",
  "mimeType='application/vnd.openxmlformats-officedocument.wordprocessingml.document'",
  "mimeType='text/plain'",
  "mimeType='text/markdown'",
  "mimeType contains 'image/'",
].join(' or ');

let cachedToken = null;
let cachedTokenExpiresAt = 0;

function waitForGsiOAuth(timeoutMs = 5000) {
  return new Promise((resolve, reject) => {
    if (window.google?.accounts?.oauth2) {
      resolve(window.google.accounts.oauth2);
      return;
    }
    const start = Date.now();
    const timer = setInterval(() => {
      if (window.google?.accounts?.oauth2) {
        clearInterval(timer);
        resolve(window.google.accounts.oauth2);
      } else if (Date.now() - start >= timeoutMs) {
        clearInterval(timer);
        reject(new Error('Không thể tải Google Identity Services. Vui lòng kiểm tra kết nối mạng.'));
      }
    }, 120);
  });
}

export async function requestDriveAccessToken({ forceConsent = false } = {}) {
  const clientId = (import.meta.env.VITE_GOOGLE_CLIENT_ID || '').trim();
  if (!clientId || clientId.startsWith('your-google-client-id')) {
    throw new Error('Chưa cấu hình VITE_GOOGLE_CLIENT_ID trong tệp .env của frontend.');
  }

  if (!forceConsent && cachedToken && Date.now() < cachedTokenExpiresAt - 60_000) {
    return cachedToken;
  }

  const oauth2 = await waitForGsiOAuth();

  return new Promise((resolve, reject) => {
    const tokenClient = oauth2.initTokenClient({
      client_id: clientId,
      scope: DRIVE_SCOPE,
      callback: (response) => {
        if (response?.error) {
          reject(
            new Error(
              response.error === 'access_denied'
                ? 'Bạn đã hủy cấp quyền truy cập Google Drive.'
                : `Không thể kết nối Google Drive (${response.error}).`
            )
          );
          return;
        }
        if (!response?.access_token) {
          reject(new Error('Không nhận được mã truy cập từ Google Drive.'));
          return;
        }
        cachedToken = response.access_token;
        const expiresInSec = Number(response.expires_in) || 3500;
        cachedTokenExpiresAt = Date.now() + expiresInSec * 1000;
        resolve(cachedToken);
      },
      error_callback: (err) => {
        reject(
          new Error(
            err?.type === 'popup_closed'
              ? 'Cửa sổ đăng nhập Google Drive đã bị đóng.'
              : 'Không thể mở cửa sổ đăng nhập Google Drive (trình duyệt có thể đang chặn popup).'
          )
        );
      },
    });

    tokenClient.requestAccessToken({ prompt: forceConsent ? 'consent' : '' });
  });
}

export function clearDriveTokenCache() {
  cachedToken = null;
  cachedTokenExpiresAt = 0;
}

export async function listDriveFiles(
  accessToken,
  searchQuery = '',
  { folderId = 'root', sortBy = 'modifiedTime desc' } = {}
) {
  const escaped = searchQuery.trim().replace(/'/g, "\\'");
  let q = `trashed=false and (${SUPPORTED_MIME_QUERY})`;
  if (escaped) {
    q = `${q} and name contains '${escaped}'`;
  } else if (folderId) {
    q = `${q} and '${folderId}' in parents`;
  }

  const orderBy =
    sortBy === 'name'
      ? 'folder,name'
      : sortBy === 'modifiedTime asc'
        ? 'folder,modifiedTime asc'
        : 'folder,modifiedTime desc';

  const params = new URLSearchParams({
    q,
    pageSize: '40',
    orderBy,
    fields: 'files(id,name,mimeType,size,modifiedTime,shared,owners(displayName,me))',
  });

  const resp = await fetch(`https://www.googleapis.com/drive/v3/files?${params.toString()}`, {
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  });

  if (resp.status === 401) {
    clearDriveTokenCache();
    throw new Error('Phiên Google Drive đã hết hạn. Vui lòng thử kết nối lại.');
  }

  const data = await resp.json().catch(() => ({}));
  if (!resp.ok) {
    const apiMsg = data?.error?.message || '';
    if (apiMsg.toLowerCase().includes('has not been used') || apiMsg.toLowerCase().includes('disabled')) {
      throw new Error(
        'Google Drive API chưa được bật trên Google Cloud Project của bạn. Hãy bật "Google Drive API" trong Google Cloud Console.'
      );
    }
    throw new Error(apiMsg || `Lỗi tải danh sách Google Drive (${resp.status}).`);
  }

  return data.files || [];
}

export async function downloadDriveFileAsFile(accessToken, driveFile) {
  const { id, name = 'document', mimeType = '' } = driveFile;

  let url = `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(id)}?alt=media`;
  let targetName = name;
  let targetMime = mimeType || 'application/octet-stream';

  if (mimeType === 'application/vnd.google-apps.document') {
    targetMime = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
    url = `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(id)}/export?mimeType=${encodeURIComponent(targetMime)}`;
    if (!targetName.toLowerCase().endsWith('.docx')) {
      targetName = `${targetName}.docx`;
    }
  } else if (mimeType === 'application/vnd.google-apps.presentation') {
    targetMime = 'application/pdf';
    url = `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(id)}/export?mimeType=${encodeURIComponent(targetMime)}`;
    if (!targetName.toLowerCase().endsWith('.pdf')) {
      targetName = `${targetName}.pdf`;
    }
  }

  const resp = await fetch(url, {
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  });

  if (!resp.ok) {
    const errText = await resp.text().catch(() => '');
    throw new Error(errText ? `Không thể tải tệp "${name}" từ Google Drive.` : `Lỗi tải tệp (${resp.status}).`);
  }

  const blob = await resp.blob();
  return new File([blob], targetName, { type: blob.type || targetMime });
}
