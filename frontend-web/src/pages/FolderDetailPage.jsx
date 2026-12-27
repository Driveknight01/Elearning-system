import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  Check,
  ChevronsUpDown,
  Edit3,
  ListFilter,
  Loader2,
  Minus,
  MoreHorizontal,
  Pin,
  PinOff,
  Plus,
  PlusCircle,
  Search,
  Share,
  Tag,
  Trash2,
  X,
} from 'lucide-react';
import MainLayout from '../components/layout/MainLayout';
import PageFooterBar from '../components/common/PageFooterBar';
import { SidebarFlashcardsIcon } from '../components/layout/SidebarIcons';
import FolderModal from '../components/library/FolderModal';
import DeleteFolderModal from '../components/library/DeleteFolderModal';
import { QUIZLET_POPUP_BACKDROP_CLASS } from '../components/common/modalStyles';
import folderApi from '../api/folderApi';
import flashcardApi from '../api/flashcardApi';
import { useAuthStore } from '../store/useAuthStore';
import { useFolderStore } from '../store/useFolderStore';
import { extractApiErrorMessage } from '../utils/userHelpers';

const RECOMMENDED_TAGS = [
  'Kiểm tra 1',
  'Kiểm tra 2',
  'Giữa kỳ',
  'Cuối kỳ',
  'Bài kiểm tra nhanh 1',
  'Chương 1',
];

const MATERIAL_TYPE_OPTIONS = [
  { id: 'sets', label: 'Học phần' },
  { id: 'guides', label: 'Hướng dẫn học' },
  { id: 'tests', label: 'Bài kiểm tra thử' },
  { id: 'solutions', label: 'Lời giải chuyên gia' },
];

const FOLDER_SORT_OPTIONS = [
  { id: 'recent', label: 'Gần đây' },
  { id: 'title', label: 'Tiêu đề' },
];

function QuizletFolderIcon({ className = 'w-10 h-9' }) {
  return (
    <svg
      viewBox="0 0 28 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <path
        d="M3.2 5.4C3.2 4.18497 4.18497 3.2 5.4 3.2H10.5C11.12 3.2 11.71 3.46 12.13 3.92L13.75 5.7H22.6C23.815 5.7 24.8 6.68497 24.8 7.9V18.6C24.8 19.815 23.815 20.8 22.6 20.8H5.4C4.18497 20.8 3.2 19.815 3.2 18.6V5.4Z"
        stroke="currentColor"
        strokeWidth="2.05"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/**
 * Crisp vector SVG matching the 3 colorful study-material icons in Image 1 (scaled +2 sizes larger).
 */
function EmptyFolderMaterialsArt({ className = 'w-[172px] h-auto' }) {
  return (
    <svg
      viewBox="0 0 180 96"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-label="Hãy bắt đầu xây dựng thư mục của bạn"
    >
      {/* Left: Blue stacked flashcards */}
      <g transform="rotate(-12 40 54)">
        <rect x="33" y="25" width="32" height="44" rx="5" fill="#90E0EF" />
        <rect x="27" y="27" width="32" height="44" rx="5" fill="#5B7BFF" />
        <rect x="20" y="30" width="34" height="45" rx="5.5" fill="#4255FF" />
      </g>

      {/* Center: Purple sparkling study guide */}
      <g>
        <rect x="70" y="18" width="40" height="52" rx="6" fill="#E36BFF" />
        <rect x="78" y="32" width="16" height="4.2" rx="2.1" fill="#FFFFFF" />
        <rect x="78" y="42" width="24" height="4.2" rx="2.1" fill="#FFFFFF" />
        <rect x="78" y="52" width="20" height="4.2" rx="2.1" fill="#FFFFFF" />
        {/* Sparkle top-right */}
        <path
          d="M104 20L106.1 25.4L111.5 27.5L106.1 29.6L104 35L101.9 29.6L96.5 27.5L101.9 25.4L104 20Z"
          fill="#22D3EE"
        />
      </g>

      {/* Right: Orange tilted checklist with blue sparkle */}
      <g transform="rotate(9 140 50)">
        <rect x="122" y="23" width="38" height="50" rx="6" fill="#FF8C24" />
        {/* Row 1 */}
        <path d="M129 36L131.5 38.5L136 33.5" stroke="#FFFFFF" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
        <rect x="140" y="34.5" width="13" height="3.8" rx="1.9" fill="#FFFFFF" />
        {/* Row 2 */}
        <path d="M129 47L131.5 49.5L136 44.5" stroke="#FFFFFF" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
        <rect x="140" y="45.5" width="13" height="3.8" rx="1.9" fill="#FFFFFF" />
        {/* Row 3 */}
        <path d="M129 58L131.5 60.5L136 55.5" stroke="#FFFFFF" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
        <rect x="140" y="56.5" width="10" height="3.8" rx="1.9" fill="#FFFFFF" />
        {/* Bottom-right sparkle */}
        <path
          d="M153 58L155.3 63.7L161 66L155.3 68.3L153 74L150.7 68.3L145 66L150.7 63.7L153 58Z"
          fill="#4255FF"
        />
      </g>
    </svg>
  );
}

function loadFolderTags(folderId) {
  try {
    const raw = localStorage.getItem(`smartflash_folder_tags_${folderId}`);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveFolderTags(folderId, tags) {
  try {
    localStorage.setItem(`smartflash_folder_tags_${folderId}`, JSON.stringify(tags));
  } catch {
    // ignore quota errors
  }
}

function loadFolderTagSetMap(folderId) {
  try {
    const raw = localStorage.getItem(`smartflash_folder_tag_sets_${folderId}`);
    const parsed = raw ? JSON.parse(raw) : {};
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
  } catch {
    return {};
  }
}

function saveFolderTagSetMap(folderId, map) {
  try {
    localStorage.setItem(`smartflash_folder_tag_sets_${folderId}`, JSON.stringify(map));
  } catch {
    // ignore quota errors
  }
}

function isFolderUnpinned(folderId) {
  try {
    const raw = localStorage.getItem('smartflash_unpinned_folders');
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) && parsed.includes(String(folderId));
  } catch {
    return false;
  }
}

function toggleFolderPinState(folderId) {
  try {
    const raw = localStorage.getItem('smartflash_unpinned_folders');
    const list = Array.isArray(raw ? JSON.parse(raw) : []) ? JSON.parse(raw || '[]') : [];
    const key = String(folderId);
    const exists = list.includes(key);
    const next = exists ? list.filter((id) => id !== key) : [...list, key];
    localStorage.setItem('smartflash_unpinned_folders', JSON.stringify(next));
    return !exists; // returns true if now unpinned
  } catch {
    return false;
  }
}

export default function FolderDetailPage() {
  const { folderId } = useParams();
  const navigate = useNavigate();
  const { user } = useAuthStore();

  const [folder, setFolder] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [toastMsg, setToastMsg] = useState('');

  // Tags & per-tag material mapping
  const [tags, setTags] = useState(() => loadFolderTags(folderId));
  const [tagSetMap, setTagSetMap] = useState(() => loadFolderTagSetMap(folderId));
  const [selectedTag, setSelectedTag] = useState('ALL');
  const [unpinned, setUnpinned] = useState(() => isFolderUnpinned(folderId));

  // Menus & Modals
  const [moreMenuOpen, setMoreMenuOpen] = useState(false);
  const [sortBy, setSortBy] = useState('recent'); // 'recent' | 'title'
  const [sortMenuOpen, setSortMenuOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [openRowMenuSetId, setOpenRowMenuSetId] = useState(null);
  const [taggingSet, setTaggingSet] = useState(null);
  const [tagModalOpen, setTagModalOpen] = useState(false);
  const [tagInput, setTagInput] = useState('');
  const [draftSelectedTags, setDraftSelectedTags] = useState([]);
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [editFolderName, setEditFolderName] = useState('');
  const [savingFolderName, setSavingFolderName] = useState(false);
  const [editingTagName, setEditingTagName] = useState(null);
  const [editTagInput, setEditTagInput] = useState('');
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [deletingFolder, setDeletingFolder] = useState(false);

  // Add Study Materials Modal (Images 5, 6, 7)
  const [addMaterialsOpen, setAddMaterialsOpen] = useState(false);
  const [materialsTab, setMaterialsTab] = useState('recents'); // 'recents' | 'library'
  const [materialType, setMaterialType] = useState('sets');
  const [typeDropdownOpen, setTypeDropdownOpen] = useState(false);
  const [createNewOpen, setCreateNewOpen] = useState(false);
  const [recentSets, setRecentSets] = useState([]);
  const [librarySets, setLibrarySets] = useState([]);
  const [loadingMaterials, setLoadingMaterials] = useState(false);
  const [togglingSetId, setTogglingSetId] = useState(null);

  const moreMenuRef = useRef(null);
  const sortMenuRef = useRef(null);
  const typeDropdownRef = useRef(null);
  const createNewRef = useRef(null);
  const tagInputRef = useRef(null);
  const editTagInputRef = useRef(null);

  const showToast = useCallback((text) => {
    setToastMsg(text);
  }, []);

  useEffect(() => {
    if (!toastMsg) return undefined;
    const t = window.setTimeout(() => setToastMsg(''), 3000);
    return () => window.clearTimeout(t);
  }, [toastMsg]);

  const loadFolder = useCallback(async () => {
    if (!folderId) return;
    setLoading(true);
    setError('');
    try {
      const res = await folderApi.getFolderById(folderId);
      setFolder(res?.data || null);
    } catch (err) {
      setError(extractApiErrorMessage(err, 'Không thể tải thông tin thư mục.'));
    } finally {
      setLoading(false);
    }
  }, [folderId]);

  useEffect(() => {
    setTags(loadFolderTags(folderId));
    setTagSetMap(loadFolderTagSetMap(folderId));
    setSelectedTag('ALL');
    setUnpinned(isFolderUnpinned(folderId));
    loadFolder();
  }, [folderId, loadFolder]);

  // Close menus on outside click / Escape
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (moreMenuRef.current && !moreMenuRef.current.contains(e.target)) {
        setMoreMenuOpen(false);
      }
      if (sortMenuRef.current && !sortMenuRef.current.contains(e.target)) {
        setSortMenuOpen(false);
      }
      if (typeDropdownRef.current && !typeDropdownRef.current.contains(e.target)) {
        setTypeDropdownOpen(false);
      }
      if (createNewRef.current && !createNewRef.current.contains(e.target)) {
        setCreateNewOpen(false);
      }
      setOpenRowMenuSetId(null);
    };
    const handleEsc = (e) => {
      if (e.key === 'Escape') {
        setMoreMenuOpen(false);
        setSortMenuOpen(false);
        setTypeDropdownOpen(false);
        setCreateNewOpen(false);
        setOpenRowMenuSetId(null);
        setTagModalOpen(false);
        setTaggingSet(null);
        setAddMaterialsOpen(false);
        setEditModalOpen(false);
        setEditingTagName(null);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    window.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      window.removeEventListener('keydown', handleEsc);
    };
  }, []);

  useEffect(() => {
    if (tagModalOpen) {
      setTagInput('');
      if (taggingSet?.id) {
        const assigned = tags.filter((t) =>
          Array.isArray(tagSetMap[t]) && tagSetMap[t].includes(taggingSet.id)
        );
        setDraftSelectedTags(assigned);
      } else {
        setDraftSelectedTags([]);
      }
      const t = window.setTimeout(() => tagInputRef.current?.focus(), 60);
      return () => window.clearTimeout(t);
    }
    return undefined;
  }, [tagModalOpen, taggingSet]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (editModalOpen && folder) {
      setEditFolderName(folder.name || '');
      setEditingTagName(null);
    }
  }, [editModalOpen, folder]);

  useEffect(() => {
    if (editingTagName) {
      setEditTagInput(editingTagName);
      const t = window.setTimeout(() => editTagInputRef.current?.focus(), 60);
      return () => window.clearTimeout(t);
    }
    return undefined;
  }, [editingTagName]);

  const handleSaveEditFolder = async () => {
    const trimmed = editFolderName.trim();
    if (!folder?.id || !trimmed) {
      setEditModalOpen(false);
      return;
    }
    if (trimmed === folder.name) {
      setEditModalOpen(false);
      return;
    }
    setSavingFolderName(true);
    try {
      const res = await folderApi.updateFolder(folder.id, {
        name: trimmed,
        description: folder.description || null,
        visibility: folder.visibility || 'PUBLIC',
      });
      if (res?.data) {
        setFolder((prev) => ({ ...prev, ...res.data }));
        useFolderStore.getState().upsertFolder(res.data);
      } else {
        setFolder((prev) => ({ ...prev, name: trimmed }));
      }
      showToast('Đã cập nhật thư mục.');
      setEditModalOpen(false);
    } catch (err) {
      showToast(extractApiErrorMessage(err, 'Không thể cập nhật thư mục.'));
    } finally {
      setSavingFolderName(false);
    }
  };

  const handleSaveEditedTag = () => {
    if (!editingTagName) return;
    const nextName = editTagInput.trim();
    if (!nextName || nextName === editingTagName) {
      setEditingTagName(null);
      return;
    }
    if (tags.includes(nextName)) {
      showToast(`Thẻ "${nextName}" đã tồn tại.`);
      return;
    }
    const nextTags = tags.map((t) => (t === editingTagName ? nextName : t));
    setTags(nextTags);
    saveFolderTags(folderId, nextTags);

    setTagSetMap((prev) => {
      const next = { ...prev };
      if (next[editingTagName]) {
        next[nextName] = next[editingTagName];
        delete next[editingTagName];
      }
      saveFolderTagSetMap(folderId, next);
      return next;
    });

    if (selectedTag === editingTagName) {
      setSelectedTag(nextName);
    }
    showToast(`Đã đổi tên thẻ thành "${nextName}".`);
    setEditingTagName(null);
  };

  const handleRemoveTag = (tagToRemove) => {
    const nextTags = tags.filter((t) => t !== tagToRemove);
    setTags(nextTags);
    saveFolderTags(folderId, nextTags);

    setTagSetMap((prev) => {
      const next = { ...prev };
      delete next[tagToRemove];
      saveFolderTagSetMap(folderId, next);
      return next;
    });

    if (selectedTag === tagToRemove) {
      setSelectedTag('ALL');
    }
    showToast(`Đã xóa thẻ "${tagToRemove}".`);
    setEditingTagName(null);
  };

  const openAddMaterialsModal = async () => {
    setAddMaterialsOpen(true);
    setLoadingMaterials(true);
    try {
      const [recentRes, myRes, savedRes] = await Promise.allSettled([
        flashcardApi.getRecentSets({ page: 0, size: 30 }),
        flashcardApi.getMySets({ page: 0, size: 50 }),
        flashcardApi.getSavedSets({ page: 0, size: 50 }),
      ]);

      const recents =
        recentRes.status === 'fulfilled'
          ? (recentRes.value?.data?.content || []).map((item) => item?.set || item).filter(Boolean)
          : [];
      const mine =
        myRes.status === 'fulfilled' ? myRes.value?.data?.content || [] : [];
      const saved =
        savedRes.status === 'fulfilled'
          ? (savedRes.value?.data?.content || []).map((item) => item?.set || item).filter(Boolean)
          : [];

      const dedupe = (arr) => {
        const seen = new Set();
        return arr.filter((s) => {
          if (!s?.id || seen.has(s.id)) return false;
          seen.add(s.id);
          return true;
        });
      };

      const mergedRecents = dedupe([...recents, ...mine]);
      const mergedLibrary = dedupe([...mine, ...saved]);
      setRecentSets(mergedRecents);
      setLibrarySets(mergedLibrary);
    } finally {
      setLoadingMaterials(false);
    }
  };

  const folderSetIds = useMemo(
    () => new Set((folder?.sets || []).map((s) => s.id)),
    [folder?.sets]
  );

  const activeScopeSetIds = useMemo(() => {
    if (selectedTag === 'ALL') return folderSetIds;
    const idsForTag = Array.isArray(tagSetMap[selectedTag]) ? tagSetMap[selectedTag] : [];
    return new Set(idsForTag.filter((id) => folderSetIds.has(id)));
  }, [selectedTag, tagSetMap, folderSetIds]);

  const handleToggleSetInFolder = async (setItem) => {
    if (!folder?.id || !setItem?.id || togglingSetId === setItem.id) return;
    setTogglingSetId(setItem.id);

    try {
      if (selectedTag === 'ALL') {
        const alreadyInFolder = folderSetIds.has(setItem.id);
        const res = alreadyInFolder
          ? await folderApi.removeSetFromFolder(folder.id, setItem.id)
          : await folderApi.addSetToFolder(folder.id, setItem.id, setItem.shareToken);
        if (res?.data) {
          setFolder(res.data);
          useFolderStore.getState().upsertFolder(res.data);
        } else {
          await loadFolder();
        }
        if (alreadyInFolder) {
          setTagSetMap((prev) => {
            const next = {};
            Object.keys(prev).forEach((k) => {
              next[k] = (prev[k] || []).filter((id) => id !== setItem.id);
            });
            saveFolderTagSetMap(folderId, next);
            return next;
          });
        }
        showToast(
          alreadyInFolder
            ? `Đã gỡ "${setItem.title}" khỏi thư mục.`
            : `Đã thêm "${setItem.title}" vào thư mục.`
        );
      } else {
        const alreadyInTag = activeScopeSetIds.has(setItem.id);
        if (alreadyInTag) {
          setTagSetMap((prev) => {
            const next = {
              ...prev,
              [selectedTag]: (prev[selectedTag] || []).filter((id) => id !== setItem.id),
            };
            saveFolderTagSetMap(folderId, next);
            return next;
          });
          showToast(`Đã gỡ "${setItem.title}" khỏi thẻ "${selectedTag}".`);
        } else {
          if (!folderSetIds.has(setItem.id)) {
            const res = await folderApi.addSetToFolder(folder.id, setItem.id, setItem.shareToken);
            if (res?.data) {
              setFolder(res.data);
              useFolderStore.getState().upsertFolder(res.data);
            } else {
              await loadFolder();
            }
          }
          setTagSetMap((prev) => {
            const existing = Array.isArray(prev[selectedTag]) ? prev[selectedTag] : [];
            const next = {
              ...prev,
              [selectedTag]: existing.includes(setItem.id) ? existing : [...existing, setItem.id],
            };
            saveFolderTagSetMap(folderId, next);
            return next;
          });
          showToast(`Đã thêm "${setItem.title}" vào thẻ "${selectedTag}".`);
        }
      }
    } catch (err) {
      showToast(extractApiErrorMessage(err, 'Không thể cập nhật học phần trong thư mục.'));
    } finally {
      setTogglingSetId(null);
    }
  };

  const handleToggleDraftTag = (tagLabel) => {
    setDraftSelectedTags((prev) =>
      prev.includes(tagLabel) ? prev.filter((t) => t !== tagLabel) : [...prev, tagLabel]
    );
  };

  const handleAddTag = () => {
    const typed = tagInput.trim();
    const candidates = [...draftSelectedTags];
    if (typed && !candidates.includes(typed)) {
      candidates.push(typed);
    }

    if (taggingSet?.id) {
      // Update folder tags if any new tag was created
      const addedFolderTags = candidates.filter((t) => !tags.includes(t));
      if (addedFolderTags.length > 0) {
        const nextTags = [...tags, ...addedFolderTags];
        setTags(nextTags);
        saveFolderTags(folderId, nextTags);
      }
      // Update set membership across all tags
      setTagSetMap((prev) => {
        const next = { ...prev };
        const allKnownTags = new Set([...tags, ...candidates]);
        allKnownTags.forEach((tagName) => {
          const cur = Array.isArray(next[tagName]) ? next[tagName] : [];
          if (candidates.includes(tagName)) {
            next[tagName] = cur.includes(taggingSet.id) ? cur : [...cur, taggingSet.id];
          } else {
            next[tagName] = cur.filter((id) => id !== taggingSet.id);
          }
        });
        saveFolderTagSetMap(folderId, next);
        return next;
      });
      showToast(`Đã cập nhật thẻ cho "${taggingSet.title}".`);
      setTagInput('');
      setDraftSelectedTags([]);
      setTaggingSet(null);
      setTagModalOpen(false);
      return;
    }

    if (candidates.length === 0) return;

    const added = candidates.filter((t) => !tags.includes(t));
    if (added.length > 0) {
      const next = [...tags, ...added];
      setTags(next);
      saveFolderTags(folderId, next);
      showToast(
        added.length === 1
          ? `Đã thêm thẻ "${added[0]}".`
          : `Đã thêm ${added.length} thẻ mới.`
      );
    }
    setTagInput('');
    setDraftSelectedTags([]);
    setTagModalOpen(false);
  };

  const handleShareFolder = async () => {
    setMoreMenuOpen(false);
    const shareUrl = `${window.location.origin}/folders/${folderId}`;
    try {
      await navigator.clipboard.writeText(shareUrl);
    } catch {
      // ignore
    }
    showToast('Đã sao chép liên kết thư mục.');
  };

  const handleTogglePin = () => {
    setMoreMenuOpen(false);
    const nowUnpinned = toggleFolderPinState(folderId);
    setUnpinned(nowUnpinned);
    showToast(nowUnpinned ? 'Đã bỏ ghim thư mục khỏi thanh bên.' : 'Đã ghim thư mục vào thanh bên.');
  };

  const handleDeleteFolder = () => {
    setMoreMenuOpen(false);
    if (!folder?.id) return;
    setDeleteModalOpen(true);
  };

  const confirmDeleteFolder = async () => {
    if (!folder?.id || deletingFolder) return;
    setDeletingFolder(true);
    try {
      await folderApi.deleteFolder(folder.id);
      useFolderStore.getState().removeFolder(folder.id);
      setDeleteModalOpen(false);
      navigate('/library?tab=folders', { replace: true });
    } catch (err) {
      showToast(extractApiErrorMessage(err, 'Không thể xóa thư mục.'));
    } finally {
      setDeletingFolder(false);
    }
  };

  const activeModalSets = materialsTab === 'recents' ? recentSets : librarySets;
  const activeTypeLabel =
    MATERIAL_TYPE_OPTIONS.find((opt) => opt.id === materialType)?.label || 'Học phần';
  const folderSets = folder?.sets || [];
  const visibleFolderSets = useMemo(() => {
    if (selectedTag === 'ALL') return folderSets;
    return folderSets.filter((s) => activeScopeSetIds.has(s.id));
  }, [selectedTag, folderSets, activeScopeSetIds]);

  const filteredVisibleSets = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    let list = visibleFolderSets;
    if (q) {
      list = list.filter(
        (s) =>
          (s.title || '').toLowerCase().includes(q) ||
          (s.description || '').toLowerCase().includes(q)
      );
    }
    if (sortBy === 'title') {
      return [...list].sort((a, b) => (a.title || '').localeCompare(b.title || '', 'vi'));
    }
    return list;
  }, [visibleFolderSets, searchQuery, sortBy]);

  const activeSortLabel =
    FOLDER_SORT_OPTIONS.find((opt) => opt.id === sortBy)?.label || 'Gần đây';

  return (
    <MainLayout>
      <div className="max-w-[1160px] mx-auto px-[28px] sm:px-[44px] pt-[30px] pb-4 flex flex-col min-h-[max(calc(100vh-4rem),860px)]">
        <div className="flex-1 pb-12">
          {loading ? (
            <div className="py-24 flex items-center justify-center gap-2.5 text-sm font-semibold text-[#586380] dark:text-[#A8B1D1]">
              <Loader2 className="w-5 h-5 animate-spin text-[#4255FF]" />
              Đang tải thư mục...
            </div>
          ) : error || !folder ? (
            <div className="py-20 text-center space-y-4">
              <p className="text-base font-bold text-[#586380] dark:text-[#A8B1D1]">
                {error || 'Không tìm thấy thư mục.'}
              </p>
              <Link
                to="/library?tab=folders"
                className="inline-flex px-6 py-2.5 rounded-full bg-[#4255FF] hover:bg-[#3545E0] text-white text-sm font-bold transition"
              >
                Quay lại thư viện
              </Link>
            </div>
          ) : (
            <div>
              {/* Header: Large Folder Icon Square + Title + Right ... Menu (Image 1) */}
              <div className="flex items-center justify-between gap-4">
                <div className="flex items-center gap-5 min-w-0">
                  <div className="w-[74px] h-[74px] rounded-xl bg-[#F3F5F9] dark:bg-[#202140] text-[#586380] dark:text-[#A8B1D1] flex items-center justify-center shrink-0">
                    <QuizletFolderIcon className="w-[46px] h-[40px]" />
                  </div>
                  <h1 className="text-[28px] sm:text-[32px] font-extrabold tracking-tight text-[#282E3E] dark:text-white truncate">
                    {folder.name}
                  </h1>
                </div>

                {/* More (...) Dropdown Menu (Image 3) */}
                <div className="relative shrink-0" ref={moreMenuRef}>
                  <button
                    type="button"
                    onClick={() => setMoreMenuOpen((prev) => !prev)}
                    aria-label="Tùy chọn thư mục"
                    aria-expanded={moreMenuOpen}
                    className="w-10 h-10 rounded-full bg-[#F6F7FB] hover:bg-[#EDEFF4] dark:bg-[#202140] dark:hover:bg-[#2E3856] text-[#586380] dark:text-[#A8B1D1] flex items-center justify-center transition-colors cursor-pointer"
                  >
                    <MoreHorizontal className="w-5 h-5" />
                  </button>

                  {moreMenuOpen && (
                    <div className="absolute right-0 mt-2 w-[210px] bg-white dark:bg-[#202140] rounded-2xl border border-[#EDEFF4] dark:border-[#2E3856] shadow-[0_12px_36px_rgba(40,46,62,0.16)] py-2 z-30">
                      <button
                        type="button"
                        onClick={() => {
                          setMoreMenuOpen(false);
                          setTagModalOpen(true);
                        }}
                        className="w-full flex items-center gap-3.5 px-5 py-3 text-[14.5px] font-bold text-[#586380] hover:bg-[#F6F7FB] hover:text-[#282E3E] dark:text-[#A8B1D1] dark:hover:bg-[#2E3856] dark:hover:text-white transition-colors cursor-pointer"
                      >
                        <Tag className="w-[18px] h-[18px]" strokeWidth={2} />
                        <span>Thêm thẻ</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setMoreMenuOpen(false);
                          setEditModalOpen(true);
                        }}
                        className="w-full flex items-center gap-3.5 px-5 py-3 text-[14.5px] font-bold text-[#586380] hover:bg-[#F6F7FB] hover:text-[#282E3E] dark:text-[#A8B1D1] dark:hover:bg-[#2E3856] dark:hover:text-white transition-colors cursor-pointer"
                      >
                        <Edit3 className="w-[18px] h-[18px]" strokeWidth={2} />
                        <span>Chỉnh sửa</span>
                      </button>
                      <button
                        type="button"
                        onClick={handleShareFolder}
                        className="w-full flex items-center gap-3.5 px-5 py-3 text-[14.5px] font-bold text-[#586380] hover:bg-[#F6F7FB] hover:text-[#282E3E] dark:text-[#A8B1D1] dark:hover:bg-[#2E3856] dark:hover:text-white transition-colors cursor-pointer"
                      >
                        <Share className="w-[18px] h-[18px]" strokeWidth={2} />
                        <span>Chia sẻ</span>
                      </button>
                      <button
                        type="button"
                        onClick={handleTogglePin}
                        className="w-full flex items-center gap-3.5 px-5 py-3 text-[14.5px] font-bold text-[#586380] hover:bg-[#F6F7FB] hover:text-[#282E3E] dark:text-[#A8B1D1] dark:hover:bg-[#2E3856] dark:hover:text-white transition-colors cursor-pointer"
                      >
                        {unpinned ? (
                          <Pin className="w-[18px] h-[18px]" strokeWidth={2} />
                        ) : (
                          <PinOff className="w-[18px] h-[18px]" strokeWidth={2} />
                        )}
                        <span>{unpinned ? 'Ghim' : 'Bỏ ghim'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={handleDeleteFolder}
                        className="w-full flex items-center gap-3.5 px-5 py-3 text-[14.5px] font-bold text-[#C91D2E] dark:text-red-400 hover:bg-red-50 dark:hover:bg-[#431F25] transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-[18px] h-[18px]" strokeWidth={2} />
                        <span>Xóa</span>
                      </button>
                    </div>
                  )}
                </div>
              </div>

              {/* Filter Pills Row: All + Tags + "+ Tag" (Image 1) */}
              <div className="mt-[34px] flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => setSelectedTag('ALL')}
                    className={`px-4 py-2 rounded-full text-[13.5px] font-bold text-[#586380] dark:text-[#A8B1D1] transition cursor-pointer ${
                      selectedTag === 'ALL'
                        ? 'bg-white dark:bg-[#202140] border-2 border-[#757D96] dark:border-[#939BB4]'
                        : 'bg-[#F6F7FB] dark:bg-[#202140] border-2 border-transparent hover:bg-[#EDEFF4] dark:hover:bg-[#2E3856]'
                    }`}
                  >
                    Tất cả
                  </button>

                  {tags.map((tag) => (
                    <button
                      key={tag}
                      type="button"
                      onClick={() => setSelectedTag(tag)}
                      className={`px-4 py-2 rounded-full text-[13.5px] font-bold text-[#586380] dark:text-[#A8B1D1] transition cursor-pointer ${
                        selectedTag === tag
                          ? 'bg-white dark:bg-[#202140] border-2 border-[#757D96] dark:border-[#939BB4]'
                          : 'bg-[#F6F7FB] dark:bg-[#202140] border-2 border-transparent hover:bg-[#EDEFF4] dark:hover:bg-[#2E3856]'
                      }`}
                    >
                      {tag}
                    </button>
                  ))}

                  <button
                    type="button"
                    onClick={() => {
                      setTaggingSet(null);
                      setTagModalOpen(true);
                    }}
                    title="Thêm thẻ mới"
                    aria-label="Thêm thẻ mới"
                    className={
                      tags.length > 0
                        ? 'w-10 h-10 rounded-full bg-[#F6F7FB] dark:bg-[#202140] border-2 border-transparent hover:bg-[#EDEFF4] dark:hover:bg-[#2E3856] text-[#586380] dark:text-[#A8B1D1] inline-flex items-center justify-center transition cursor-pointer'
                        : 'inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#F6F7FB] dark:bg-[#202140] border-2 border-transparent hover:bg-[#EDEFF4] dark:hover:bg-[#2E3856] text-[#586380] dark:text-[#A8B1D1] text-[13.5px] font-bold transition cursor-pointer'
                    }
                  >
                    <Plus className="w-4 h-4" strokeWidth={2.3} />
                    {tags.length === 0 && <span>Thẻ</span>}
                  </button>
                </div>
              </div>

              {/* Empty Folder Box (Images 1 & 2) OR Sort + Search Toolbar + Sets List */}
              {visibleFolderSets.length === 0 ? (
                <div className="mt-7 rounded-2xl bg-[#F6F7FB] dark:bg-[#202140] pt-[76px] pb-[50px] px-6 flex flex-col items-center justify-center text-center">
                  <EmptyFolderMaterialsArt className="w-[172px] h-auto select-none" />
                  <p className="mt-5 text-[15.5px] font-extrabold text-[#282E3E] dark:text-white tracking-tight">
                    Hãy bắt đầu xây dựng thư mục của bạn
                  </p>
                  <button
                    type="button"
                    onClick={openAddMaterialsModal}
                    className="mt-5 px-7 py-3 rounded-full bg-[#4255FF] hover:bg-[#3545E0] text-white text-[14.5px] font-bold transition shadow-xs cursor-pointer"
                  >
                    Thêm tài liệu học tập
                  </button>
                </div>
              ) : (
                <div className="pb-24">
                  {/* Sort Dropdown + Search Input (matching Library Flashcards tab — Images 1 & 2) */}
                  <div className="mt-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="relative w-fit" ref={sortMenuRef}>
                      <button
                        type="button"
                        onClick={() => setSortMenuOpen((prev) => !prev)}
                        aria-expanded={sortMenuOpen}
                        aria-haspopup="listbox"
                        className={`inline-flex items-center gap-2 px-4 py-2 rounded-full text-[14px] font-bold text-[#586380] dark:text-[#A8B1D1] transition-colors cursor-pointer ${
                          sortMenuOpen
                            ? 'bg-[#EDEFF4] dark:bg-[#2E3856] text-[#282E3E] dark:text-white'
                            : 'bg-transparent hover:bg-[#F6F7FB] dark:hover:bg-[#202140]'
                        }`}
                      >
                        <span>{activeSortLabel}</span>
                        <ChevronsUpDown className="w-3.5 h-3.5 text-[#586380] dark:text-[#A8B1D1]" />
                      </button>

                      {sortMenuOpen && (
                        <div
                          role="listbox"
                          className="absolute left-0 mt-2 w-[210px] bg-white dark:bg-[#202140] rounded-2xl border border-[#EDEFF4] dark:border-[#2E3856] shadow-[0_10px_32px_rgba(40,46,62,0.14)] py-2.5 z-30"
                        >
                          {FOLDER_SORT_OPTIONS.map((opt) => (
                            <button
                              key={opt.id}
                              type="button"
                              role="option"
                              aria-selected={sortBy === opt.id}
                              onClick={() => {
                                setSortBy(opt.id);
                                setSortMenuOpen(false);
                              }}
                              className="w-full text-left px-5 py-2.5 text-[14.5px] font-bold text-[#586380] dark:text-[#A8B1D1] hover:bg-[#F6F7FB] hover:text-[#282E3E] dark:hover:bg-[#2E3856] dark:hover:text-white transition-colors cursor-pointer"
                            >
                              {opt.label}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>

                    <div className="relative w-full sm:w-[393px]">
                      <input
                        type="text"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="Tìm kiếm trong thư mục này"
                        className="w-full h-[49px] pl-4 pr-11 rounded-xl bg-[#F6F7FB] dark:bg-[#202140] border-2 border-transparent focus:bg-white dark:focus:bg-[#0A082D] focus:border-[#8C9EFF] text-[14px] font-medium text-[#282E3E] dark:text-white placeholder:text-[#939BB4] placeholder:font-semibold dark:placeholder:text-[#7E89AC] outline-none transition-all"
                      />
                      <Search className="w-[18px] h-[18px] text-[#586380] dark:text-[#A8B1D1] absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    </div>
                  </div>

                  {filteredVisibleSets.length === 0 ? (
                    <p className="pt-[48px] pb-8 text-center text-sm font-medium text-[#586380] dark:text-[#A8B1D1]">
                      Không tìm thấy học phần nào khớp với &quot;{searchQuery}&quot;.
                    </p>
                  ) : (
                    <div className="pt-[30px] space-y-[8px]">
                      {filteredVisibleSets.map((set) => {
                        const menuOpen = openRowMenuSetId === set.id;
                        return (
                          <div
                            key={set.id}
                            className="group px-4 py-3.5 rounded-[12px] bg-transparent hover:bg-[#F6F7FB] dark:hover:bg-[#202140] flex items-center justify-between gap-4 transition-colors"
                          >
                            <Link
                              to={`/sets/${set.id}`}
                              className="flex items-center gap-4 min-w-0 flex-1"
                            >
                              <div className="w-10 h-10 rounded-lg bg-[#E6F4FE] dark:bg-[#1E3A5F] text-[#0284C7] dark:text-[#38BDF8] flex items-center justify-center shrink-0">
                                <SidebarFlashcardsIcon className="w-7 h-7" />
                              </div>
                              <div className="min-w-0">
                                <p className="text-[14px] font-semibold tracking-[-0.01em] text-[#282E3E] dark:text-white truncate leading-[1.35]">
                                  {set.title}
                                </p>
                                <p className="mt-0.5 text-[13.5px] font-bold text-[#757D96] dark:text-[#939BB4] flex items-center truncate">
                                  <span className="shrink-0">Học phần</span>
                                  <span
                                    className="mx-2 w-[3.5px] h-[3.5px] rounded-full bg-[#757D96] dark:bg-[#939BB4] shrink-0"
                                    aria-hidden="true"
                                  />
                                  <span className="shrink-0">{set.cardCount ?? 0} thuật ngữ</span>
                                </p>
                              </div>
                            </Link>

                            <div
                              className="relative shrink-0"
                              onMouseDown={(e) => e.stopPropagation()}
                              onClick={(e) => e.stopPropagation()}
                            >
                              <button
                                type="button"
                                onClick={() =>
                                  setOpenRowMenuSetId((prev) => (prev === set.id ? null : set.id))
                                }
                                aria-label="Tùy chọn học phần"
                                className={`p-2 rounded-full text-[#586380] hover:bg-[#EDEFF4] dark:text-[#A8B1D1] dark:hover:bg-[#2E3856] transition-colors cursor-pointer ${
                                  menuOpen ? 'bg-[#EDEFF4] dark:bg-[#2E3856]' : ''
                                }`}
                              >
                                <MoreHorizontal className="w-5 h-5" />
                              </button>

                              {menuOpen && (
                                <div className="absolute right-0 mt-1.5 w-[230px] bg-white dark:bg-[#202140] rounded-2xl border border-[#EDEFF4] dark:border-[#2E3856] shadow-[0_12px_36px_rgba(40,46,62,0.16)] py-2 z-30">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setOpenRowMenuSetId(null);
                                      setTaggingSet(set);
                                      setTagModalOpen(true);
                                    }}
                                    className="w-full flex items-center gap-3.5 px-5 py-2.5 text-[14.5px] font-bold text-[#586380] hover:bg-[#F6F7FB] hover:text-[#282E3E] dark:text-[#A8B1D1] dark:hover:bg-[#2E3856] dark:hover:text-white transition-colors cursor-pointer"
                                  >
                                    <Tag className="w-[18px] h-[18px]" strokeWidth={2} />
                                    <span>Thêm hoặc xóa thẻ</span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setOpenRowMenuSetId(null);
                                      handleToggleSetInFolder(set);
                                    }}
                                    disabled={togglingSetId === set.id}
                                    className="w-full flex items-center gap-3.5 px-5 py-2.5 text-[14.5px] font-bold text-[#586380] hover:bg-[#F6F7FB] hover:text-[#282E3E] dark:text-[#A8B1D1] dark:hover:bg-[#2E3856] dark:hover:text-white transition-colors cursor-pointer"
                                  >
                                    <Minus className="w-[18px] h-[18px]" strokeWidth={2.2} />
                                    <span>
                                      {selectedTag === 'ALL' ? 'Gỡ khỏi thư mục' : 'Gỡ khỏi thẻ này'}
                                    </span>
                                  </button>
                                </div>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {/* Floating Bottom Pill Dock (Images 1 & 2) */}
                  <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-30 bg-white dark:bg-[#202140] rounded-full shadow-[0_8px_32px_rgba(40,46,62,0.16)] border border-[#EDEFF4] dark:border-[#2E3856] px-3 py-2.5 flex items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => {
                        const first = filteredVisibleSets[0] || visibleFolderSets[0];
                        if (first?.id) navigate(`/sets/${first.id}/flashcards`);
                      }}
                      className="h-[44px] px-6 rounded-full bg-[#F6F7FB] hover:bg-[#EDEFF4] dark:bg-[#2E3856] dark:hover:bg-[#3A466B] text-[#586380] dark:text-white text-[14.5px] font-bold transition-colors cursor-pointer"
                    >
                      Học
                    </button>
                    <button
                      type="button"
                      onClick={openAddMaterialsModal}
                      className="h-[44px] px-6 rounded-full bg-[#4255FF] hover:bg-[#3545E0] text-white text-[14.5px] font-bold inline-flex items-center gap-2 transition-colors shadow-xs cursor-pointer"
                    >
                      <Plus className="w-4 h-4" strokeWidth={2.5} />
                      <span>Thêm học phần</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        <PageFooterBar
          onPrivacyClick={() =>
            showToast('Chính sách quyền riêng tư của ELearner đang được áp dụng.')
          }
          onTermsClick={() =>
            showToast('Điều khoản sử dụng của ELearner đang được áp dụng.')
          }
        />
      </div>

      {/* ADD OR REMOVE TAGS MODAL FOR A SPECIFIC SET (Image 1) */}
      {tagModalOpen && taggingSet && (() => {
        const initialAssigned = tags.filter(
          (t) => Array.isArray(tagSetMap[t]) && tagSetMap[t].includes(taggingSet.id)
        );
        const hasChanges =
          initialAssigned.length !== draftSelectedTags.length ||
          initialAssigned.some((t) => !draftSelectedTags.includes(t));

        return (
          <div
            className={QUIZLET_POPUP_BACKDROP_CLASS}
            onMouseDown={(e) => {
              if (e.target === e.currentTarget) {
                setTagModalOpen(false);
                setTaggingSet(null);
              }
            }}
          >
            <div
              role="dialog"
              aria-modal="true"
              aria-labelledby="add-remove-tags-modal-title"
              className="w-full max-w-[472px] min-h-[305px] max-h-[445px] bg-white dark:bg-[#202140] rounded-[20px] shadow-[0_20px_60px_rgba(15,23,42,0.22)] relative quizlet-popup-drop-in flex flex-col overflow-hidden"
            >
              <button
                type="button"
                onClick={() => {
                  setTagModalOpen(false);
                  setTaggingSet(null);
                }}
                aria-label="Đóng"
                className="absolute top-5 right-5 z-20 w-9 h-9 rounded-full bg-[#F6F7FB] hover:bg-[#EDEFF4] dark:bg-[#2E3856] dark:hover:bg-[#3A466B] text-[#586380] dark:text-[#A8B1D1] flex items-center justify-center transition-colors cursor-pointer"
              >
                <X className="w-[18px] h-[18px]" strokeWidth={2.2} />
              </button>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!hasChanges) {
                    setTagModalOpen(false);
                    setTaggingSet(null);
                    return;
                  }
                  handleAddTag();
                }}
                className="relative flex-1 min-h-0 flex flex-col"
              >
                <div className="flex-1 overflow-y-auto quizlet-modal-scroll pt-7 sm:pt-8 px-7 sm:px-8 pb-20">
                  <h2
                    id="add-remove-tags-modal-title"
                    className="text-[27px] sm:text-[29px] font-extrabold tracking-[-0.02em] text-[#282E3E] dark:text-white pr-10 leading-tight"
                  >
                    Thêm hoặc xóa thẻ
                  </h2>

                  <div className="mt-[31px] flex flex-wrap items-center gap-2.5">
                    {tags.map((tag) => {
                      const isSelected = draftSelectedTags.includes(tag);
                      return (
                        <button
                          key={tag}
                          type="button"
                          onClick={() => handleToggleDraftTag(tag)}
                          className={`inline-flex items-center gap-2.5 px-4 py-2 rounded-full text-[14px] font-bold transition-colors cursor-pointer ${
                            isSelected
                              ? 'bg-[#EDEFFF] hover:bg-[#E1E5FF] dark:bg-[#2E3856] dark:hover:bg-[#3A466B] text-[#4255FF] dark:text-[#8E9BFF]'
                              : 'bg-[#F6F7FB] hover:bg-[#EDEFF4] dark:bg-[#171836] dark:hover:bg-[#2E3856] text-[#586380] dark:text-[#A8B1D1]'
                          }`}
                        >
                          {isSelected ? (
                            <span className="w-[18px] h-[18px] rounded-full bg-[#4255FF] text-white flex items-center justify-center shrink-0">
                              <Check className="w-3 h-3" strokeWidth={3} />
                            </span>
                          ) : (
                            <span className="w-[18px] h-[18px] rounded-full border-[1.8px] border-[#586380] dark:border-[#939BB4] shrink-0" />
                          )}
                          <span>{tag}</span>
                        </button>
                      );
                    })}

                    <button
                      type="button"
                      onClick={() => setTaggingSet(null)}
                      title="Tạo thẻ mới"
                      aria-label="Tạo thẻ mới"
                      className="h-[38px] px-5 rounded-full bg-[#F6F7FB] hover:bg-[#EDEFF4] dark:bg-[#171836] dark:hover:bg-[#2E3856] text-[#586380] dark:text-[#A8B1D1] inline-flex items-center justify-center transition-colors cursor-pointer"
                    >
                      <Plus className="w-[18px] h-[18px]" strokeWidth={2.2} />
                    </button>
                  </div>
                </div>

                {/* Soft bottom mist + pinned Done button */}
                <div className="pointer-events-none absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-white via-white/90 to-transparent dark:from-[#202140] dark:via-[#202140]/90" />
                <div className="absolute bottom-5 right-6 z-10">
                  <button
                    type="submit"
                    disabled={!hasChanges}
                    className={`h-[44px] px-7 rounded-full text-[14.5px] font-bold transition-colors ${
                      hasChanges
                        ? 'bg-[#4255FF] hover:bg-[#3545E0] text-white cursor-pointer shadow-xs'
                        : 'bg-[#F6F7FB] dark:bg-[#2E3856]/60 text-[#C4CADB] dark:text-[#64708D] cursor-not-allowed'
                    }`}
                  >
                    Xong
                  </button>
                </div>
              </form>
            </div>
          </div>
        );
      })()}

      {/* NEW TAG MODAL (Image 4 & Current Tags selected view) */}
      {tagModalOpen && !taggingSet && (() => {
        const remainingRecommended = RECOMMENDED_TAGS.filter(
          (chip) => !draftSelectedTags.includes(chip) && !tags.includes(chip)
        );
        const canAddTag = draftSelectedTags.length > 0 || Boolean(tagInput.trim());
        return (
          <div
            className={QUIZLET_POPUP_BACKDROP_CLASS}
            onMouseDown={(e) => {
              if (e.target === e.currentTarget) setTagModalOpen(false);
            }}
          >
            <div
              role="dialog"
              aria-modal="true"
              aria-labelledby="new-tag-modal-title"
              className="w-full max-w-[472px] h-[430px] max-h-[calc(100vh-120px)] bg-white dark:bg-[#202140] rounded-[20px] shadow-[0_20px_60px_rgba(15,23,42,0.22)] relative quizlet-popup-drop-in flex flex-col overflow-hidden"
            >
              <button
                type="button"
                onClick={() => setTagModalOpen(false)}
                aria-label="Đóng"
                className="absolute top-5 right-5 z-20 w-9 h-9 rounded-full bg-[#F6F7FB] hover:bg-[#EDEFF4] dark:bg-[#2E3856] dark:hover:bg-[#3A466B] text-[#586380] dark:text-[#A8B1D1] flex items-center justify-center transition-colors cursor-pointer"
              >
                <X className="w-[18px] h-[18px]" strokeWidth={2.2} />
              </button>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  handleAddTag();
                }}
                className="relative flex-1 min-h-0 flex flex-col"
              >
                <div className="flex-1 overflow-y-auto quizlet-modal-scroll pt-7 sm:pt-8 px-7 sm:px-8 pb-20">
                  <h2
                    id="new-tag-modal-title"
                    className="text-[29px] font-extrabold tracking-[-0.02em] text-[#282E3E] dark:text-white pr-10 leading-tight"
                  >
                    Thẻ mới
                  </h2>

                  <div className="mt-6">
                    <input
                      ref={tagInputRef}
                      type="text"
                      maxLength={50}
                      value={tagInput}
                      onChange={(e) => setTagInput(e.target.value)}
                      placeholder="Tên thẻ"
                      className="w-full h-[53px] px-4 rounded-xl bg-[#F6F7FB] dark:bg-[#0A082D] border-2 border-transparent focus:bg-white dark:focus:bg-[#0A082D] focus:border-[#8C9EFF] text-[14.5px] font-medium text-[#282E3E] dark:text-white placeholder:text-[#757D96] outline-none transition-all"
                    />
                  </div>

                  {draftSelectedTags.length > 0 && (
                    <div className="mt-7">
                      <p className="text-[13px] font-bold text-[#586380] dark:text-[#A8B1D1]">
                        Thẻ hiện tại
                      </p>
                      <div className="mt-[15px] flex flex-wrap gap-2.5">
                        {draftSelectedTags.map((chip) => (
                          <button
                            key={chip}
                            type="button"
                            onClick={() => handleToggleDraftTag(chip)}
                            className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-[#EDEFFF] hover:bg-[#E1E5FF] dark:bg-[#2E3856] dark:hover:bg-[#3A466B] text-[#4255FF] dark:text-[#8E9BFF] text-[13.5px] font-bold transition-colors cursor-pointer"
                          >
                            <span className="w-[18px] h-[18px] rounded-full bg-[#4255FF] text-white flex items-center justify-center shrink-0">
                              <Check className="w-3 h-3" strokeWidth={3} />
                            </span>
                            <span>{chip}</span>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {remainingRecommended.length > 0 && (
                    <div className="mt-7">
                      <p className="text-[13px] font-bold text-[#586380] dark:text-[#A8B1D1]">
                        Đề xuất
                      </p>

                      <div className="mt-[15px] flex flex-wrap gap-2.5">
                        {remainingRecommended.map((chip) => (
                          <button
                            key={chip}
                            type="button"
                            onClick={() => handleToggleDraftTag(chip)}
                            className="px-4 py-2 rounded-full bg-[#F6F7FB] hover:bg-[#EDEFF4] dark:bg-[#171836] dark:hover:bg-[#2E3856] text-[#586380] dark:text-[#A8B1D1] text-[13.5px] font-bold transition-colors cursor-pointer"
                          >
                            {chip}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                {/* Soft bottom mist + pinned Add button */}
                <div className="pointer-events-none absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-white via-white/90 to-transparent dark:from-[#202140] dark:via-[#202140]/90" />
                <div className="absolute bottom-5 right-6 z-10">
                  <button
                    type="submit"
                    disabled={!canAddTag}
                    className={`h-[44px] px-7 rounded-full text-[14.5px] font-bold transition-colors ${
                      canAddTag
                        ? 'bg-[#4255FF] hover:bg-[#3545E0] text-white cursor-pointer shadow-xs'
                        : 'bg-[#F6F7FB] dark:bg-[#2E3856]/60 text-[#C4CADB] dark:text-[#64708D] cursor-not-allowed'
                    }`}
                  >
                    Thêm
                  </button>
                </div>
              </form>
            </div>
          </div>
        );
      })()}

      {/* ADD STUDY MATERIALS MODAL (Images 5, 6, 7) */}
      {addMaterialsOpen && (
        <div
          className={QUIZLET_POPUP_BACKDROP_CLASS}
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setAddMaterialsOpen(false);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="add-materials-modal-title"
            className="w-full max-w-[774px] bg-white dark:bg-[#202140] rounded-[20px] shadow-[0_20px_60px_rgba(15,23,42,0.22)] relative quizlet-popup-drop-in h-[460px] max-h-[calc(100vh-120px)] flex flex-col overflow-hidden"
          >
            <button
              type="button"
              onClick={() => setAddMaterialsOpen(false)}
              aria-label="Đóng"
              className="absolute top-5 right-5 z-10 w-9 h-9 rounded-full bg-[#F6F7FB] hover:bg-[#EDEFF4] dark:bg-[#2E3856] dark:hover:bg-[#3A466B] text-[#586380] dark:text-[#A8B1D1] flex items-center justify-center transition-colors cursor-pointer"
            >
              <X className="w-[18px] h-[18px]" strokeWidth={2.2} />
            </button>

            <div className="px-8 sm:px-9 pt-8 pb-4 shrink-0">
              <h2
                id="add-materials-modal-title"
                className="text-[26px] sm:text-[28px] font-extrabold tracking-[-0.02em] text-[#282E3E] dark:text-white pr-10"
              >
                Thêm tài liệu học tập
              </h2>

              {/* 2 Pill Tabs: Recents / Your library (Image 5) */}
              <div className="mt-5 flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => setMaterialsTab('recents')}
                  className={`px-4 py-1.5 rounded-full text-[14px] font-bold transition-colors cursor-pointer ${
                    materialsTab === 'recents'
                      ? 'bg-white dark:bg-[#202140] text-[#282E3E] dark:text-white border-[1.5px] border-[#586380] dark:border-[#9AA7FF]'
                      : 'bg-[#F6F7FB] dark:bg-[#171836] text-[#586380] dark:text-[#A8B1D1] border-[1.5px] border-transparent hover:bg-[#EDEFF4]'
                  }`}
                >
                  Gần đây
                </button>
                <button
                  type="button"
                  onClick={() => setMaterialsTab('library')}
                  className={`px-4 py-1.5 rounded-full text-[14px] font-bold transition-colors cursor-pointer ${
                    materialsTab === 'library'
                      ? 'bg-white dark:bg-[#202140] text-[#282E3E] dark:text-white border-[1.5px] border-[#586380] dark:border-[#9AA7FF]'
                      : 'bg-[#F6F7FB] dark:bg-[#171836] text-[#586380] dark:text-[#A8B1D1] border-[1.5px] border-transparent hover:bg-[#EDEFF4]'
                  }`}
                >
                  Thư viện của bạn
                </button>
              </div>

              {/* Toolbar: Left Type Filter Dropdown (Image 6) + Right "+ Create new" Dropdown (Image 7) */}
              <div className="mt-5 flex items-center justify-between gap-3">
                <div className="relative" ref={typeDropdownRef}>
                  <button
                    type="button"
                    onClick={() => setTypeDropdownOpen((prev) => !prev)}
                    className="inline-flex items-center gap-2 text-[14px] font-bold text-[#586380] hover:text-[#282E3E] dark:text-[#A8B1D1] dark:hover:text-white transition-colors cursor-pointer"
                  >
                    <span>{activeTypeLabel}</span>
                    <ListFilter className="w-4 h-4" />
                  </button>

                  {typeDropdownOpen && (
                    <div className="absolute left-0 mt-2 w-[235px] bg-white dark:bg-[#202140] rounded-2xl border border-[#EDEFF4] dark:border-[#2E3856] shadow-[0_12px_36px_rgba(40,46,62,0.16)] py-2.5 z-30">
                      {MATERIAL_TYPE_OPTIONS.map((opt) => {
                        const isSelected = materialType === opt.id;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => {
                              setMaterialType(opt.id);
                              setTypeDropdownOpen(false);
                            }}
                            className={`w-full flex items-center justify-between px-5 py-2.5 text-[14.5px] font-bold transition-colors cursor-pointer ${
                              isSelected
                                ? 'text-[#4255FF] dark:text-[#8E9BFF]'
                                : 'text-[#586380] hover:bg-[#F6F7FB] hover:text-[#282E3E] dark:text-[#A8B1D1] dark:hover:bg-[#2E3856] dark:hover:text-white'
                            }`}
                          >
                            <span>{opt.label}</span>
                            {isSelected && <Check className="w-4 h-4 text-[#4255FF] dark:text-[#8E9BFF]" strokeWidth={2.5} />}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>

                <div className="relative" ref={createNewRef}>
                  <button
                    type="button"
                    onClick={() => setCreateNewOpen((prev) => !prev)}
                    className="inline-flex items-center gap-1.5 text-[14px] font-bold text-[#4255FF] hover:text-[#3545E0] dark:text-[#8E9BFF] transition-colors cursor-pointer"
                  >
                    <Plus className="w-4 h-4" strokeWidth={2.4} />
                    <span>Tạo mới</span>
                  </button>

                  {createNewOpen && (
                    <div className="absolute right-0 mt-2 w-[210px] bg-white dark:bg-[#202140] rounded-2xl border border-[#EDEFF4] dark:border-[#2E3856] shadow-[0_12px_36px_rgba(40,46,62,0.16)] py-2 z-30">
                      <Link
                        to="/sets/create?new=1"
                        onClick={() => {
                          setCreateNewOpen(false);
                          setAddMaterialsOpen(false);
                        }}
                        className="flex items-center gap-3 px-5 py-2.5 text-[14.5px] font-bold text-[#586380] hover:bg-[#F6F7FB] hover:text-[#282E3E] dark:text-[#A8B1D1] dark:hover:bg-[#2E3856] dark:hover:text-white transition-colors"
                      >
                        <SidebarFlashcardsIcon className="w-5 h-5 text-[#586380] dark:text-[#A8B1D1]" />
                        <span>Bộ thẻ ghi nhớ</span>
                      </Link>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Scrollable List of Sets (Image 5) */}
            <div className="flex-1 overflow-y-auto modal-soft-scrollbar px-6 sm:px-7 pb-4 space-y-1">
              {loadingMaterials ? (
                <div className="py-12 flex items-center justify-center gap-2 text-sm font-semibold text-[#586380] dark:text-[#A8B1D1]">
                  <Loader2 className="w-4 h-4 animate-spin text-[#4255FF]" />
                  Đang tải danh sách học phần...
                </div>
              ) : materialType !== 'sets' ? (
                <p className="py-12 text-center text-sm font-semibold text-[#757D96] dark:text-[#A8B1D1]">
                  Chưa có mục nào trong danh mục &quot;{activeTypeLabel}&quot;.
                </p>
              ) : activeModalSets.length === 0 ? (
                <p className="py-12 text-center text-sm font-semibold text-[#757D96] dark:text-[#A8B1D1]">
                  Bạn chưa có học phần nào. Hãy bấm &quot;+ Tạo mới&quot; để tạo bộ thẻ đầu tiên.
                </p>
              ) : (
                activeModalSets.map((item) => {
                  const isAdded = activeScopeSetIds.has(item.id);
                  const authorLabel =
                    item.owner?.id === user?.id ? 'bạn' : item.owner?.username || 'ẩn danh';
                  return (
                    <div
                      key={item.id}
                      onClick={() => handleToggleSetInFolder(item)}
                      className={`px-3 py-3 rounded-[12px] cursor-pointer flex items-center justify-between gap-4 transition-colors ${
                        isAdded
                          ? 'bg-[#F6F7FB] dark:bg-[#171836]'
                          : 'hover:bg-[#F6F7FB] dark:hover:bg-[#171836]'
                      }`}
                    >
                      <div className="flex items-center gap-4 min-w-0 flex-1">
                        <div className="w-10 h-10 rounded-lg bg-[#E6F4FE] dark:bg-[#1E3A5F] text-[#0284C7] dark:text-[#38BDF8] flex items-center justify-center shrink-0">
                          <SidebarFlashcardsIcon className="w-7 h-7" />
                        </div>
                        <div className="min-w-0">
                          <p className="text-[14px] font-semibold tracking-[-0.01em] text-[#282E3E] dark:text-white truncate leading-[1.35]">
                            {item.title}
                          </p>
                          <p className="mt-0.5 text-[13.5px] font-bold text-[#757D96] dark:text-[#939BB4] flex items-center truncate">
                            <span className="shrink-0">Học phần</span>
                            <span
                              className="mx-2 w-[3.5px] h-[3.5px] rounded-full bg-[#757D96] dark:bg-[#939BB4] shrink-0"
                              aria-hidden="true"
                            />
                            <span className="shrink-0">{item.cardCount ?? 0} thuật ngữ</span>
                            <span
                              className="mx-2 w-[3.5px] h-[3.5px] rounded-full bg-[#757D96] dark:bg-[#939BB4] shrink-0"
                              aria-hidden="true"
                            />
                            <span className="truncate">bởi {authorLabel}</span>
                          </p>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleToggleSetInFolder(item);
                        }}
                        disabled={togglingSetId === item.id}
                        aria-label={isAdded ? 'Gỡ khỏi thư mục' : 'Thêm vào thư mục'}
                        className="w-8 h-8 rounded-full flex items-center justify-center shrink-0 hover:bg-[#EDEFF4] dark:hover:bg-[#2E3856] transition-colors cursor-pointer"
                      >
                        {togglingSetId === item.id ? (
                          <Loader2 className="w-4 h-4 animate-spin text-[#586380]" />
                        ) : isAdded ? (
                          <span className="w-[21px] h-[21px] rounded-full bg-[#586380] dark:bg-[#9AA7FF] text-white dark:text-[#0A082D] flex items-center justify-center transition-transform duration-150 scale-100">
                            <Check className="w-3.5 h-3.5 stroke-[3]" />
                          </span>
                        ) : (
                          <PlusCircle
                            className="w-[21px] h-[21px] text-[#586380] dark:text-[#A8B1D1] stroke-[1.7]"
                          />
                        )}
                      </button>
                    </div>
                  );
                })
              )}
            </div>

            {/* Footer with right-aligned blue "Done" button (Image 5) */}
            <div className="pl-8 sm:pl-9 pr-5 sm:pr-6 py-4 border-t border-[#EDEFF4] dark:border-[#2E3856] flex items-center justify-end shrink-0">
              <button
                type="button"
                onClick={() => setAddMaterialsOpen(false)}
                className="h-[44px] px-7 rounded-full bg-[#4255FF] hover:bg-[#3545E0] text-white text-[14.5px] font-bold transition shadow-xs cursor-pointer"
              >
                Xong
              </button>
            </div>
          </div>
        </div>
      )}

      {/* EDIT FOLDER MODAL (Image 1) & EDIT TAG MODAL (Image 2) */}
      {editModalOpen && !editingTagName && (
        <div
          className={QUIZLET_POPUP_BACKDROP_CLASS}
          onMouseDown={(e) => {
            if (e.target === e.currentTarget && !savingFolderName) setEditModalOpen(false);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Chỉnh sửa thư mục"
            className="w-full max-w-[472px] min-h-[340px] max-h-[calc(100vh-120px)] bg-white dark:bg-[#202140] rounded-[20px] shadow-[0_20px_60px_rgba(15,23,42,0.22)] relative quizlet-popup-drop-in flex flex-col overflow-hidden"
          >
            <button
              type="button"
              onClick={() => setEditModalOpen(false)}
              disabled={savingFolderName}
              aria-label="Đóng"
              className="absolute top-5 right-5 z-20 w-9 h-9 rounded-full bg-[#F6F7FB] hover:bg-[#EDEFF4] dark:bg-[#2E3856] dark:hover:bg-[#3A466B] text-[#586380] dark:text-[#A8B1D1] flex items-center justify-center transition-colors cursor-pointer"
            >
              <X className="w-[18px] h-[18px]" strokeWidth={2.2} />
            </button>

            <div className="flex-1 overflow-y-auto quizlet-modal-scroll px-7 sm:px-8 pt-8 pb-6">
              {/* Centered Folder Icon + Editable Folder Title (Image 1) */}
              <div className="flex flex-col items-center text-center">
                <QuizletFolderIcon className="w-[46px] h-[40px] text-[#586380] dark:text-[#A8B1D1]" />
                <input
                  type="text"
                  maxLength={150}
                  value={editFolderName}
                  onChange={(e) => setEditFolderName(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleSaveEditFolder();
                    }
                  }}
                  aria-label="Tên thư mục"
                  className="mt-3 w-full px-4 py-1.5 rounded-lg text-center text-[22px] font-extrabold text-[#282E3E] dark:text-white bg-transparent hover:bg-[#F6F7FB] focus:bg-[#F6F7FB] dark:hover:bg-[#171836] dark:focus:bg-[#171836] outline-none transition-colors"
                />
              </div>

              {/* Tags list (Image 1) */}
              <div className="mt-6">
                <p className="text-[13.5px] font-bold text-[#282E3E] dark:text-white">
                  Thẻ
                </p>

                {tags.length === 0 ? (
                  <div className="mt-3 w-full py-5 px-4 rounded-xl bg-[#F6F7FB] dark:bg-[#171836] text-center text-[14.5px] font-bold text-[#586380] dark:text-[#A8B1D1]">
                    Thư mục này chưa có thẻ nào
                  </div>
                ) : (
                  <div className="mt-3 space-y-[13px]">
                    {tags.map((tag) => (
                      <div
                        key={tag}
                        className="w-full px-[26px] py-4 rounded-full bg-[#F6F7FB] dark:bg-[#171836] flex items-center justify-between gap-3"
                      >
                        <span className="text-[14.5px] font-bold text-[#586380] dark:text-[#A8B1D1] truncate">
                          {tag}
                        </span>
                        <button
                          type="button"
                          onClick={() => setEditingTagName(tag)}
                          className="text-[14.5px] font-bold text-[#4255FF] hover:text-[#3545E0] dark:text-[#8E9BFF] transition-colors shrink-0 cursor-pointer"
                        >
                          Chỉnh sửa
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <div className="px-7 sm:px-8 pb-6 pt-2 flex items-center justify-end shrink-0">
              <button
                type="button"
                onClick={handleSaveEditFolder}
                disabled={savingFolderName || !editFolderName.trim()}
                className="inline-flex items-center justify-center gap-2 h-[46px] px-7 rounded-full bg-[#4255FF] hover:bg-[#3545E0] disabled:opacity-60 text-white text-[15px] font-bold transition shadow-xs cursor-pointer"
              >
                {savingFolderName && <Loader2 className="w-4 h-4 animate-spin" />}
                <span>Xong</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* EDIT TAG SUB-MODAL (Image 2) */}
      {editModalOpen && editingTagName && (() => {
        const trimmed = editTagInput.trim();
        const canSave = Boolean(trimmed) && trimmed !== editingTagName;
        return (
          <div
            className={QUIZLET_POPUP_BACKDROP_CLASS}
            onMouseDown={(e) => {
              if (e.target === e.currentTarget) setEditingTagName(null);
            }}
          >
            <div
              role="dialog"
              aria-modal="true"
              aria-labelledby="edit-tag-modal-title"
              className="w-full max-w-[472px] bg-white dark:bg-[#202140] rounded-[20px] shadow-[0_20px_60px_rgba(15,23,42,0.22)] relative quizlet-popup-drop-in px-7 sm:px-8 pt-9 pb-6"
            >
              <button
                type="button"
                onClick={() => setEditingTagName(null)}
                aria-label="Đóng"
                className="absolute top-5 right-5 w-9 h-9 rounded-full bg-[#F6F7FB] hover:bg-[#EDEFF4] dark:bg-[#2E3856] dark:hover:bg-[#3A466B] text-[#586380] dark:text-[#A8B1D1] flex items-center justify-center transition-colors cursor-pointer"
              >
                <X className="w-[18px] h-[18px]" strokeWidth={2.2} />
              </button>

              <h2
                id="edit-tag-modal-title"
                className="text-[27px] sm:text-[29px] font-extrabold tracking-[-0.02em] text-[#282E3E] dark:text-white pr-10 leading-tight"
              >
                Chỉnh sửa thẻ
              </h2>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (canSave) handleSaveEditedTag();
                }}
                className="mt-5"
              >
                <input
                  ref={editTagInputRef}
                  type="text"
                  maxLength={50}
                  value={editTagInput}
                  onChange={(e) => setEditTagInput(e.target.value)}
                  placeholder="Tên thẻ"
                  className="w-full h-[50px] px-4 rounded-[10px] bg-white dark:bg-[#0A082D] border-[1.5px] border-[#9AA7FF] focus:border-[#4255FF] dark:border-[#4B5884] dark:focus:border-[#8C9EFF] text-[15px] font-medium text-[#282E3E] dark:text-white outline-none transition-colors"
                />

                <div className="mt-[49px] flex items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => handleRemoveTag(editingTagName)}
                    className="text-[14.5px] font-bold text-[#C91D2E] hover:text-red-700 dark:text-red-400 transition-colors cursor-pointer"
                  >
                    Xóa thẻ
                  </button>

                  <button
                    type="submit"
                    disabled={!canSave}
                    className={`h-[44px] px-7 rounded-full text-[14.5px] font-bold transition-colors ${
                      canSave
                        ? 'bg-[#4255FF] hover:bg-[#3545E0] text-white cursor-pointer shadow-xs'
                        : 'bg-[#F6F7FB] dark:bg-[#2E3856]/60 text-[#C4CADB] dark:text-[#64708D] cursor-not-allowed'
                    }`}
                  >
                    Lưu
                  </button>
                </div>
              </form>
            </div>
          </div>
        );
      })()}

      <DeleteFolderModal
        open={deleteModalOpen}
        deleting={deletingFolder}
        onCancel={() => setDeleteModalOpen(false)}
        onConfirm={confirmDeleteFolder}
      />

      {toastMsg && (
        <div className="fixed bottom-6 right-6 z-50 px-4 py-3 rounded-xl bg-[#282E3E] dark:bg-[#2E3856] text-white text-sm font-semibold shadow-lg">
          {toastMsg}
        </div>
      )}
    </MainLayout>
  );
}
