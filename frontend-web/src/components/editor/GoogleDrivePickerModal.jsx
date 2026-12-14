import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowDown,
  ArrowDownAZ,
  ArrowUp,
  ChevronRight,
  FileImage,
  FileText,
  Folder,
  Loader2,
  Search,
  User,
  X,
} from 'lucide-react';
import {
  downloadDriveFileAsFile,
  listDriveFiles,
  requestDriveAccessToken,
} from '../../utils/googleDriveClient';

export function GoogleDriveIcon({ className = 'w-[18px] h-[18px]' }) {
  return (
    <svg viewBox="0 0 87.3 78" className={className} aria-hidden="true">
      <path
        d="m6.6 66.85 3.85 6.65c.8 1.4 1.95 2.5 3.3 3.3l13.75-23.8h-27.5c0 1.55.4 3.1 1.2 4.5z"
        fill="#0066da"
      />
      <path
        d="m43.65 25-13.75-23.8c-1.35.8-2.5 1.9-3.3 3.3l-25.4 44a9.06 9.06 0 0 0 -1.2 4.5h27.5z"
        fill="#00ac47"
      />
      <path
        d="m73.55 76.8c1.35-.8 2.5-1.9 3.3-3.3l1.6-2.75 7.65-13.25c.8-1.4 1.2-2.95 1.2-4.5h-27.502l5.852 11.5z"
        fill="#ea4335"
      />
      <path
        d="m43.65 25 13.75-23.8c-1.35-.8-2.9-1.2-4.5-1.2h-18.5c-1.6 0-3.15.45-4.5 1.2z"
        fill="#00832d"
      />
      <path
        d="m59.8 53h-32.3l-13.75 23.8c1.35.8 2.9 1.2 4.5 1.2h50.8c1.6 0 3.15-.45 4.5-1.2z"
        fill="#2684fc"
      />
      <path
        d="m73.4 26.5-12.7-22c-.8-1.4-1.95-2.5-3.3-3.3l-13.75 23.8 16.15 28h27.45c0-1.55-.4-3.1-1.2-4.5z"
        fill="#ffba00"
      />
    </svg>
  );
}

const FOLDER_MIME = 'application/vnd.google-apps.folder';

function DriveRowIcon({ file }) {
  const mime = (file.mimeType || '').toLowerCase();
  if (mime === FOLDER_MIME) {
    return (
      <span className="relative inline-flex items-center justify-center w-5 h-5 shrink-0 text-[#202124] dark:text-[#E2E8F0]">
        <Folder className="w-[18px] h-[18px] fill-current" strokeWidth={1.6} />
        {file.shared && (
          <User className="w-[8.5px] h-[8.5px] text-white dark:text-[#1A1C3D] absolute bottom-[4px]" strokeWidth={2.8} />
        )}
      </span>
    );
  }
  if (mime === 'application/vnd.google-apps.document' || mime.includes('wordprocessingml')) {
    return <FileText className="w-[18px] h-[18px] text-[#4285F4] shrink-0" strokeWidth={2} />;
  }
  if (mime === 'application/vnd.google-apps.presentation') {
    return <FileText className="w-[18px] h-[18px] text-[#F4B400] shrink-0" strokeWidth={2} />;
  }
  if (mime === 'application/pdf') {
    return <FileText className="w-[18px] h-[18px] text-[#EA4335] shrink-0" strokeWidth={2} />;
  }
  if (mime.startsWith('image/')) {
    return <FileImage className="w-[18px] h-[18px] text-[#0F9D58] shrink-0" strokeWidth={2} />;
  }
  return <FileText className="w-[18px] h-[18px] text-[#5F6368] dark:text-[#9AA3B8] shrink-0" strokeWidth={2} />;
}

function getOwnerLabel(file) {
  const owner = file?.owners?.[0];
  if (!owner) return 'tôi';
  if (owner.me) return 'tôi';
  return owner.displayName || 'tôi';
}

function formatPickerDate(iso) {
  if (!iso) return '';
  try {
    return new Date(iso).toLocaleDateString('vi-VN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
  } catch {
    return '';
  }
}

export default function GoogleDrivePickerModal({
  open,
  accessToken,
  maxSelect = 5,
  onClose,
  onAttachFiles,
  onTokenRefresh,
}) {
  const [query, setQuery] = useState('');
  const [files, setFiles] = useState([]);
  const [loading, setLoading] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [error, setError] = useState('');
  const [selectedIds, setSelectedIds] = useState([]);
  const [sortBy, setSortBy] = useState('modifiedTime desc'); // 'modifiedTime desc' | 'modifiedTime asc' | 'name'
  const [folderPath, setFolderPath] = useState([{ id: 'root', name: 'Drive của tôi' }]);

  const currentFolder = folderPath[folderPath.length - 1];

  const fetchFiles = async (token, searchText, folderId, sortOrder) => {
    if (!token) return;
    setLoading(true);
    setError('');
    try {
      const list = await listDriveFiles(token, searchText, {
        folderId,
        sortBy: sortOrder,
      });
      setFiles(list);
    } catch (err) {
      setError(err?.message || 'Không thể tải danh sách tệp từ Google Drive.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!open) {
      setSelectedIds([]);
      setQuery('');
      setError('');
      setSortBy('modifiedTime desc');
      setFolderPath([{ id: 'root', name: 'Drive của tôi' }]);
      return;
    }
    if (accessToken) {
      fetchFiles(accessToken, '', 'root', 'modifiedTime desc');
    }
  }, [open, accessToken]);

  useEffect(() => {
    if (!open) return undefined;
    const handleEsc = (e) => {
      if (e.key === 'Escape' && !downloading) onClose();
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [open, downloading, onClose]);

  if (!open || typeof document === 'undefined') return null;

  const selectedFilesOnly = files.filter(
    (f) => selectedIds.includes(f.id) && f.mimeType !== FOLDER_MIME
  );

  const handleRowClick = (file, e) => {
    if (downloading) return;
    const multi = e.ctrlKey || e.metaKey;
    if (file.mimeType === FOLDER_MIME) {
      setSelectedIds([file.id]);
      return;
    }
    setSelectedIds((prev) => {
      const prevFilesOnly = prev.filter((id) => {
        const item = files.find((x) => x.id === id);
        return item && item.mimeType !== FOLDER_MIME;
      });
      if (!multi) return [file.id];
      if (prevFilesOnly.includes(file.id)) {
        return prevFilesOnly.filter((id) => id !== file.id);
      }
      if (prevFilesOnly.length >= maxSelect) return prevFilesOnly;
      return [...prevFilesOnly, file.id];
    });
  };

  const handleRowDoubleClick = async (file) => {
    if (downloading) return;
    if (file.mimeType === FOLDER_MIME) {
      const nextPath = [...folderPath, { id: file.id, name: file.name }];
      setFolderPath(nextPath);
      setSelectedIds([]);
      setQuery('');
      fetchFiles(accessToken, '', file.id, sortBy);
      return;
    }
    await attachSpecificFiles([file]);
  };

  const handleBreadcrumbClick = (idx) => {
    if (loading || downloading) return;
    const nextPath = folderPath.slice(0, idx + 1);
    const target = nextPath[nextPath.length - 1];
    setFolderPath(nextPath);
    setSelectedIds([]);
    setQuery('');
    fetchFiles(accessToken, '', target.id, sortBy);
  };

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    setSelectedIds([]);
    fetchFiles(accessToken, query, currentFolder.id, sortBy);
  };

  const handleToggleAlphaSort = () => {
    const nextSort = sortBy === 'name' ? 'modifiedTime desc' : 'name';
    setSortBy(nextSort);
    fetchFiles(accessToken, query, currentFolder.id, nextSort);
  };

  const handleToggleDateSort = () => {
    const nextSort = sortBy === 'modifiedTime desc' ? 'modifiedTime asc' : 'modifiedTime desc';
    setSortBy(nextSort);
    fetchFiles(accessToken, query, currentFolder.id, nextSort);
  };

  const handleSwitchAccount = async () => {
    setError('');
    setLoading(true);
    try {
      const newToken = await requestDriveAccessToken({ forceConsent: true });
      onTokenRefresh?.(newToken);
      setFolderPath([{ id: 'root', name: 'Drive của tôi' }]);
      setSelectedIds([]);
      await fetchFiles(newToken, query, 'root', sortBy);
    } catch (err) {
      setError(err?.message || 'Không thể kết nối lại Google Drive.');
    } finally {
      setLoading(false);
    }
  };

  const attachSpecificFiles = async (targetFiles) => {
    if (!targetFiles.length || !accessToken) return;
    setDownloading(true);
    setError('');
    try {
      const downloaded = [];
      for (const meta of targetFiles) {
        const fileObj = await downloadDriveFileAsFile(accessToken, meta);
        downloaded.push(fileObj);
      }
      onAttachFiles?.(downloaded);
      onClose();
    } catch (err) {
      setError(err?.message || 'Không thể tải tệp đã chọn từ Google Drive.');
    } finally {
      setDownloading(false);
    }
  };

  const handleConfirmSelect = async () => {
    // If user selected a folder and clicked "Chọn", open that folder
    if (selectedIds.length === 1) {
      const single = files.find((f) => f.id === selectedIds[0]);
      if (single?.mimeType === FOLDER_MIME) {
        handleRowDoubleClick(single);
        return;
      }
    }
    if (selectedFilesOnly.length === 0) return;
    await attachSpecificFiles(selectedFilesOnly);
  };

  const canClickSelect =
    !downloading &&
    (selectedFilesOnly.length > 0 ||
      (selectedIds.length === 1 &&
        files.find((f) => f.id === selectedIds[0])?.mimeType === FOLDER_MIME));

  return createPortal(
    <div
      data-no-drag="true"
      onClick={() => {
        if (!downloading) onClose();
      }}
      className="fixed inset-0 z-[95] bg-white/55 dark:bg-[#0A082D]/65 flex items-center justify-center p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[820px] h-[560px] max-h-[88vh] bg-white dark:bg-[#1A1C3D] border border-[#DADCE0] dark:border-[#2E3856] rounded-[4px] shadow-[0_6px_28px_rgba(0,0,0,0.22)] flex flex-col overflow-hidden"
      >
        {/* Top Title Bar (Google Picker style) */}
        <div className="px-6 pt-4 pb-3 flex items-center justify-between gap-3 shrink-0">
          <h2 className="text-[20px] font-normal text-[#202124] dark:text-white leading-tight">
            Chọn tệp
          </h2>
          <button
            type="button"
            disabled={downloading}
            onClick={onClose}
            aria-label="Đóng"
            className="w-7 h-7 flex items-center justify-center text-[#5F6368] hover:text-[#202124] dark:text-[#A8B1D1] dark:hover:text-white transition-colors"
          >
            <X className="w-[18px] h-[18px]" strokeWidth={2.2} />
          </button>
        </div>

        {/* Search Input + Search Button + Sort A-Z Button */}
        <div className="px-6 pb-3 flex items-center justify-between gap-3 shrink-0">
          <form onSubmit={handleSearchSubmit} className="flex items-center gap-2.5 flex-1 max-w-[465px]">
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder=""
              aria-label="Tìm tệp trên Google Drive"
              className="flex-1 h-[30px] px-2.5 rounded-[2px] bg-white dark:bg-[#24264A] border border-[#D9D9D9] dark:border-[#3A466B] focus:border-[#4D90FE] text-[13px] text-[#202124] dark:text-white outline-none transition-colors"
            />
            <button
              type="submit"
              disabled={loading || downloading}
              title="Tìm kiếm"
              aria-label="Tìm kiếm"
              className="w-[62px] h-[30px] rounded-[2px] bg-[#F5F5F5] hover:bg-[#EBEBEB] dark:bg-[#2E3856] dark:hover:bg-[#3A466B] border border-[#DCDCDC] dark:border-[#3A466B] text-[#444444] dark:text-[#CBD5E1] flex items-center justify-center transition-colors shrink-0"
            >
              <Search className="w-[15px] h-[15px]" strokeWidth={2.2} />
            </button>
          </form>

          <button
            type="button"
            disabled={loading || downloading}
            onClick={handleToggleAlphaSort}
            title={sortBy === 'name' ? 'Đang sắp xếp theo tên (A-Z)' : 'Sắp xếp theo tên (A-Z)'}
            className={`w-[36px] h-[30px] rounded-[2px] border flex items-center justify-center transition-colors shrink-0 ${
              sortBy === 'name'
                ? 'bg-[#E8F0FE] border-[#4D90FE] text-[#1A73E8] dark:bg-[#2E3856] dark:border-[#8E9BFF] dark:text-[#8E9BFF]'
                : 'bg-[#F5F5F5] hover:bg-[#EBEBEB] border-[#DCDCDC] text-[#5F6368] dark:bg-[#24264A] dark:border-[#3A466B] dark:text-[#CBD5E1]'
            }`}
          >
            <ArrowDownAZ className="w-[16px] h-[16px]" strokeWidth={2} />
          </button>
        </div>

        {/* Folder Breadcrumb (only shown when inside a subfolder) */}
        {folderPath.length > 1 && (
          <div className="px-6 pb-2 flex items-center gap-1 text-[12.5px] text-[#5F6368] dark:text-[#A8B1D1] overflow-x-auto shrink-0">
            {folderPath.map((crumb, idx) => (
              <React.Fragment key={crumb.id}>
                {idx > 0 && <ChevronRight className="w-3.5 h-3.5 shrink-0 opacity-60" />}
                <button
                  type="button"
                  onClick={() => handleBreadcrumbClick(idx)}
                  className={`hover:text-[#202124] dark:hover:text-white truncate max-w-[180px] ${
                    idx === folderPath.length - 1 ? 'font-semibold text-[#202124] dark:text-white' : ''
                  }`}
                >
                  {crumb.name}
                </button>
              </React.Fragment>
            ))}
          </div>
        )}

        {/* Error banner */}
        {error && (
          <div className="mx-6 mb-2 px-3 py-2 rounded-[2px] bg-[#FCE8E6] dark:bg-[#4A2525] text-[12.5px] font-medium text-[#C5221F] dark:text-rose-300 shrink-0">
            {error}
          </div>
        )}

        {/* Column Headers: Name | Owner | Last modified */}
        <div className="px-6 h-[38px] border-t border-b border-[#E5E5E5] dark:border-[#2E3856] flex items-center text-[13px] font-medium text-[#3C4043] dark:text-[#CBD5E1] shrink-0 select-none">
          <div className="flex-1 min-w-0 pr-3">Tên</div>
          <div className="w-[155px] shrink-0 pr-3">Chủ sở hữu</div>
          <button
            type="button"
            onClick={handleToggleDateSort}
            className="w-[175px] shrink-0 flex items-center gap-1.5 text-left hover:text-[#202124] dark:hover:text-white transition-colors"
          >
            <span>Sửa đổi lần cuối</span>
            {sortBy === 'modifiedTime asc' ? (
              <ArrowUp className="w-[14px] h-[14px]" strokeWidth={2.1} />
            ) : (
              <ArrowDown className="w-[14px] h-[14px]" strokeWidth={2.1} />
            )}
          </button>
        </div>

        {/* Scrollable Rows */}
        <div className="flex-1 overflow-y-auto divide-y divide-[#F1F3F4] dark:divide-[#2E3856]">
          {loading ? (
            <div className="h-full flex flex-col items-center justify-center gap-2 text-[#5F6368] dark:text-[#A8B1D1]">
              <Loader2 className="w-5 h-5 animate-spin text-[#4D90FE]" />
              <span className="text-[13px]">Đang tải tệp từ Google Drive...</span>
            </div>
          ) : files.length === 0 ? (
            <div className="h-full flex items-center justify-center text-[13.5px] text-[#5F6368] dark:text-[#A8B1D1]">
              Không có tệp hoặc thư mục phù hợp.
            </div>
          ) : (
            files.map((file) => {
              const isSelected = selectedIds.includes(file.id);
              return (
                <div
                  key={file.id}
                  role="button"
                  tabIndex={0}
                  onClick={(e) => handleRowClick(file, e)}
                  onDoubleClick={() => handleRowDoubleClick(file)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') handleRowDoubleClick(file);
                  }}
                  className={`px-6 h-[44px] flex items-center text-[13px] cursor-pointer select-none transition-colors ${
                    isSelected
                      ? 'bg-[#EAEAEA] dark:bg-[#2E3856] text-[#202124] dark:text-white'
                      : 'hover:bg-[#F5F5F5] dark:hover:bg-[#24264A] text-[#202124] dark:text-[#E2E8F0]'
                  }`}
                >
                  <div className="flex-1 min-w-0 pr-3 flex items-center gap-3.5">
                    <DriveRowIcon file={file} />
                    <span className="truncate">{file.name}</span>
                  </div>
                  <div className="w-[155px] shrink-0 pr-3 text-[#3C4043] dark:text-[#A8B1D1] truncate">
                    {getOwnerLabel(file)}
                  </div>
                  <div className="w-[175px] shrink-0 text-[#3C4043] dark:text-[#A8B1D1] truncate">
                    {formatPickerDate(file.modifiedTime)}
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Bottom Action Bar (Select / Cancel on left, Switch account on right) */}
        <div className="px-6 py-3.5 border-t border-[#E5E5E5] dark:border-[#2E3856] flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              disabled={!canClickSelect}
              onClick={handleConfirmSelect}
              className={`h-[30px] min-w-[74px] px-4 rounded-[2px] text-[12.5px] font-semibold inline-flex items-center justify-center gap-1.5 transition-colors ${
                canClickSelect
                  ? 'bg-[#4D90FE] hover:bg-[#357AE8] text-white'
                  : 'bg-[#A6C8FF] text-white cursor-not-allowed'
              }`}
            >
              {downloading && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              <span>
                {downloading
                  ? 'Đang tải...'
                  : selectedFilesOnly.length > 1
                    ? `Chọn (${selectedFilesOnly.length})`
                    : 'Chọn'}
              </span>
            </button>

            <button
              type="button"
              disabled={downloading}
              onClick={onClose}
              className="h-[30px] min-w-[74px] px-4 rounded-[2px] bg-[#F5F5F5] hover:bg-[#EBEBEB] dark:bg-[#2E3856] dark:hover:bg-[#3A466B] border border-[#DCDCDC] dark:border-[#3A466B] text-[12.5px] font-semibold text-[#3C4043] dark:text-[#E2E8F0] transition-colors"
            >
              Hủy
            </button>
          </div>

          <button
            type="button"
            disabled={loading || downloading}
            onClick={handleSwitchAccount}
            className="text-[12px] font-medium text-[#5F6368] hover:text-[#1A73E8] dark:text-[#A8B1D1] dark:hover:text-[#8E9BFF] transition-colors"
          >
            Đổi tài khoản Google
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}
