import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  ArrowLeftRight,
  ChevronLeft,
  Keyboard,
  Link2,
  Loader2,
  Lock,
  Plus,
  ScanText,
  Search,
  ShieldAlert,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import MainLayout from '../components/layout/MainLayout';
import CardEditorRow from '../components/editor/CardEditorRow';
import BulkImportModal from '../components/editor/BulkImportModal';
import OcrScanModal from '../components/editor/OcrScanModal';
import AccessControlModal from '../components/editor/AccessControlModal';
import DeleteSetConfirmModal from '../components/editor/DeleteSetConfirmModal';
import GeneratedCardReviewRow from '../components/editor/GeneratedCardReviewRow';
import { rememberSelectedLanguage } from '../components/editor/LanguagePickerPopover';
import SmartAssistBar from '../components/editor/SmartAssistBar';
import flashcardApi from '../api/flashcardApi';
import { useAuthStore } from '../store/useAuthStore';
import { extractApiErrorMessage } from '../utils/userHelpers';
import { createDraftCard, normalizePrefillData } from '../utils/bulkCardParser';
import { encodeCardImages, parseCardMedia } from '../utils/cardMediaHelper';
import {
  getSetDraftById,
  hasDraftContent,
  loadSetDrafts,
  removeSetDraft,
  upsertSetDraft,
} from '../utils/setDraftStorage';

function PublicGlobeIcon({ className = 'w-4 h-4' }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      className={className}
      aria-hidden="true"
    >
      <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-1 17.93c-3.95-.49-7-3.85-7-7.93 0-.62.08-1.21.21-1.79L9 15v1c0 1.1.9 2 2 2v1.93zm6.9-2.54c-.26-.81-1-1.39-1.9-1.39h-1v-3c0-.55-.45-1-1-1H8v-2h2c.55 0 1-.45 1-1V7h2c1.1 0 2-.9 2-2v-.41c2.93 1.19 5 4.06 5 7.41 0 2.08-.8 3.97-2.1 5.39z" />
    </svg>
  );
}

const VISIBILITY_META = {
  PUBLIC: { label: 'Công khai', icon: PublicGlobeIcon },
  LINK_ONLY: { label: 'Người có liên kết', icon: Link2 },
  PRIVATE: { label: 'Riêng tư', icon: Lock },
};

const EDITOR_SHORTCUTS = [
  { label: 'Thêm thẻ', sub: '(chèn ngay dưới thẻ hiện tại)', keys: ['Ctrl', 'Shift', '↓'] },
  { label: 'Mặt hoặc thẻ tiếp theo', keys: ['Tab'] },
  { label: 'Di chuyển thẻ lên/xuống', keys: ['Alt', '↑', '/', '↓'], rawJoin: true },
  { label: 'Mở thư viện hình ảnh', sub: '(dùng Tab và Enter để chọn ảnh)', keys: ['Ctrl', 'Shift', 'I'] },
  { label: 'Tải ảnh lên', keys: ['Ctrl', 'Shift', 'U'] },
  { label: 'Bật/tắt gợi ý tự động', keys: ['Ctrl', 'Shift', 'A'] },
  { label: 'Mở ghi âm giọng nói', keys: ['Ctrl', 'Shift', 'O'] },
  { label: 'In đậm chữ', keys: ['Ctrl', 'B'] },
  { label: 'In nghiêng chữ', keys: ['Ctrl', 'I'] },
  { label: 'Gạch chân chữ', keys: ['Ctrl', 'U'] },
  { label: 'Mở thanh tìm kiếm', sub: '(chỉ tìm trong nội dung thẻ)', keys: ['Ctrl', 'Shift', 'F'] },
];

export default function SetEditorPage() {
  const { id } = useParams();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const location = useLocation();
  const { user } = useAuthStore();

  const isEditMode = Boolean(id);
  const fromChatbot = Boolean(location.state?.fromChatbot);
  const requestedDraftId = !isEditMode ? searchParams.get('draftId') : null;
  const forceNewDraft = !isEditMode && searchParams.get('new') === '1';
  const prefillData = !isEditMode ? location.state?.prefillData : null;

  // Form states
  const [title, setTitle] = useState('');
  const [titleFocused, setTitleFocused] = useState(false);
  const [description, setDescription] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [visibility, setVisibility] = useState('PUBLIC');
  const [termLang, setTermLang] = useState('');
  const [defLang, setDefLang] = useState('');
  const [tags, setTags] = useState([]);
  const [sourceType, setSourceType] = useState('MANUAL');
  const [cards, setCards] = useState(() => [createDraftCard(), createDraftCard()]);

  // Edit mode extras
  const [shareToken, setShareToken] = useState('');
  const [regenerateShareToken, setRegenerateShareToken] = useState(false);

  // Page & toolbar states
  const [categories, setCategories] = useState([]);
  const [loadingPage, setLoadingPage] = useState(isEditMode);
  const [accessDenied, setAccessDenied] = useState(false);
  const [savingMode, setSavingMode] = useState(null); // null | 'save' | 'study'
  const [deleting, setDeleting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [langErrorMsg, setLangErrorMsg] = useState('');
  const [showValidationErrors, setShowValidationErrors] = useState(false);
  const [prefillBannerVisible, setPrefillBannerVisible] = useState(false);

  // Quizlet toolbar toggles ("Gợi ý" = live word-typing autocomplete)
  const [autoSuggestEnabled, setAutoSuggestEnabled] = useState(true);
  const [searchOpen, setSearchOpen] = useState(false);
  const [cardSearchQuery, setCardSearchQuery] = useState('');
  const [searchFilterOpen, setSearchFilterOpen] = useState(false);
  const [searchWholeWord, setSearchWholeWord] = useState(false);
  const [searchMatchCase, setSearchMatchCase] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [shortcutsViewportTop, setShortcutsViewportTop] = useState(12);
  const [smartAssistOpen, setSmartAssistOpen] = useState(false);
  const [selectedCardKeys, setSelectedCardKeys] = useState([]);
  const [pendingAiCards, setPendingAiCards] = useState([]);
  const [pendingAiLanguages, setPendingAiLanguages] = useState({ termLang: '', defLang: '' });
  const [pendingModifiedByKey, setPendingModifiedByKey] = useState({}); // { [clientKey]: { term, definition, imageUrl } }
  const bottomSearchInputRef = useRef(null);
  const shortcutsRef = useRef(null);
  const shortcutsBtnRef = useRef(null);
  const shortcutsPanelRef = useRef(null);
  const shortcutsAnchorDocTopRef = useRef(12);
  const searchFilterRef = useRef(null);

  // Modals
  const [bulkModalOpen, setBulkModalOpen] = useState(false);
  const [ocrModalOpen, setOcrModalOpen] = useState(false);
  const [accessModalOpen, setAccessModalOpen] = useState(false);
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);

  // Vertical-only pointer drag-to-reorder state (X-axis locked, 50% threshold, GPU-smooth sibling push)
  const [pointerDrag, setPointerDrag] = useState(null); // { fromIdx, targetIdx, offsetY, draggedHeight } | null
  const dragSessionRef = useRef(null);
  const cardRowRefs = useRef({});
  const cardsRef = useRef(cards);
  cardsRef.current = cards;

  // Sticky bar on scroll + Draft auto-save/restore (both Create and Edit modes)
  const [isScrolled, setIsScrolled] = useState(false);
  const [swapping, setSwapping] = useState(false);
  const [autoSaveStatus, setAutoSaveStatus] = useState('idle'); // 'idle' | 'saving' | 'saved'
  const [lastSavedAt, setLastSavedAt] = useState(null);
  const [nowTick, setNowTick] = useState(() => Date.now());
  const swapTimerRef = useRef(null);
  const autoSaveTimerRef = useRef(null);
  const dirtySinceSaveRef = useRef(false);
  const [draftToastOpen, setDraftToastOpen] = useState(false);
  const [draftHydrated, setDraftHydrated] = useState(Boolean(prefillData));
  const [activeDraftId, setActiveDraftId] = useState(() =>
    isEditMode ? `edit_${id}` : requestedDraftId || `create_${Date.now()}`
  );
  const editBaselineRef = useRef(null);
  const editOriginalDataRef = useRef(null);
  const userIdKey = user?.id || 'guest';

  const serializeEditorSnapshot = (data) =>
    JSON.stringify({
      title: data.title || '',
      description: data.description || '',
      categoryId: data.categoryId || '',
      visibility: data.visibility || 'PUBLIC',
      termLang: data.termLang || '',
      defLang: data.defLang || '',
      tags: Array.isArray(data.tags) ? data.tags : [],
      cards: (data.cards || []).map((c) => ({
        id: c.id || null,
        term: c.term || '',
        definition: c.definition || '',
        hint: c.hint || '',
        imageUrl: c.imageUrl || '',
        termImageUrl: c.termImageUrl || '',
        defImageUrl: c.defImageUrl || '',
        audioUrl: c.audioUrl || '',
        conceptTag: c.conceptTag || '',
        imageSide: c.imageSide || 'definition',
      })),
    });

  useEffect(() => {
    const onScroll = () => setIsScrolled(window.scrollY > 72);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    return () => {
      if (swapTimerRef.current) clearTimeout(swapTimerRef.current);
      if (autoSaveTimerRef.current) clearTimeout(autoSaveTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (autoSaveStatus !== 'saved' || !lastSavedAt) return undefined;
    const timer = setInterval(() => setNowTick(Date.now()), 15000);
    return () => clearInterval(timer);
  }, [autoSaveStatus, lastSavedAt]);

  const triggerAutoSaveFeedback = (force = false) => {
    if (!force && !dirtySinceSaveRef.current) return;
    dirtySinceSaveRef.current = false;
    setAutoSaveStatus('saving');
    if (autoSaveTimerRef.current) clearTimeout(autoSaveTimerRef.current);
    autoSaveTimerRef.current = setTimeout(() => {
      const now = Date.now();
      setAutoSaveStatus('saved');
      setLastSavedAt(now);
      setNowTick(now);
    }, 550);
  };

  const autoSaveLabel = useMemo(() => {
    if (autoSaveStatus === 'saving') return 'Đang lưu...';
    if (autoSaveStatus === 'saved' && lastSavedAt) {
      const diffSec = Math.max(0, Math.floor((nowTick - lastSavedAt) / 1000));
      if (diffSec < 60) return 'Đã lưu vừa xong';
      const diffMin = Math.floor(diffSec / 60);
      if (diffMin < 60) return `Đã lưu ${diffMin} phút trước`;
      const diffHr = Math.floor(diffMin / 60);
      return `Đã lưu ${diffHr} giờ trước`;
    }
    return '';
  }, [autoSaveStatus, lastSavedAt, nowTick]);

  useEffect(() => {
    if (!shortcutsOpen) return undefined;
    const handleScroll = () => {
      const nextTop = shortcutsAnchorDocTopRef.current - window.scrollY;
      setShortcutsViewportTop(nextTop);
      const panelEl = shortcutsPanelRef.current;
      if (panelEl) {
        const panelHeight = panelEl.offsetHeight || 0;
        if (nextTop + panelHeight <= 0) {
          setShortcutsOpen(false);
        }
      }
    };
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, [shortcutsOpen]);

  // Restore saved draft in Create mode (unless AI Chatbot prefillData or ?new=1 is provided)
  useEffect(() => {
    if (isEditMode) return;
    if (prefillData) {
      setActiveDraftId(`create_${Date.now()}`);
      setDraftHydrated(true);
      return;
    }
    if (forceNewDraft) {
      setActiveDraftId(`create_${Date.now()}`);
      setTitle('');
      setDescription('');
      setCategoryId('');
      setVisibility('PUBLIC');
      setTermLang('');
      setDefLang('');
      setTags([]);
      setSourceType('MANUAL');
      setCards([createDraftCard(), createDraftCard()]);
      setDraftToastOpen(false);
      setDraftHydrated(true);
      return;
    }

    try {
      let targetDraft = null;
      if (requestedDraftId) {
        targetDraft = getSetDraftById(userIdKey, requestedDraftId);
      } else {
        const allDrafts = loadSetDrafts(userIdKey);
        targetDraft = allDrafts.find((d) => d.mode === 'create') || null;
      }

      if (targetDraft && hasDraftContent(targetDraft)) {
        setActiveDraftId(targetDraft.draftId);
        setTitle(targetDraft.title || '');
        setDescription(targetDraft.description || '');
        setCategoryId(targetDraft.categoryId || '');
        setVisibility(targetDraft.visibility || 'PUBLIC');
        setTermLang(targetDraft.termLang || '');
        setDefLang(targetDraft.defLang || '');
        setTags(Array.isArray(targetDraft.tags) ? targetDraft.tags : []);
        setSourceType(targetDraft.sourceType || 'MANUAL');
        if (Array.isArray(targetDraft.cards) && targetDraft.cards.length > 0) {
          setCards(targetDraft.cards.map((c) => createDraftCard(c)));
        }
        if (!requestedDraftId) {
          setDraftToastOpen(true);
        }
      } else {
        setActiveDraftId(requestedDraftId || `create_${Date.now()}`);
      }
    } catch {
      // Ignore malformed draft
    } finally {
      setDraftHydrated(true);
    }
  }, [isEditMode, prefillData, forceNewDraft, requestedDraftId, userIdKey]);

  // Auto-save draft whenever user edits (both Create mode & unsaved Edit mode)
  useEffect(() => {
    if (!draftHydrated || loadingPage) return;

    const cleanCards = cards.map(
      ({ id: cardId, term, definition, hint, imageUrl, termImageUrl, defImageUrl, audioUrl, conceptTag, imageSide }) => ({
        id: cardId || null,
        term,
        definition,
        hint,
        imageUrl,
        termImageUrl,
        defImageUrl,
        audioUrl,
        conceptTag,
        imageSide,
      })
    );

    if (isEditMode) {
      if (!editBaselineRef.current) return;
      const currentSnapshot = serializeEditorSnapshot({
        title,
        description,
        categoryId,
        visibility,
        termLang,
        defLang,
        tags,
        cards: cleanCards,
      });
      if (currentSnapshot === editBaselineRef.current) {
        removeSetDraft(userIdKey, `edit_${id}`);
        return;
      }
      upsertSetDraft(userIdKey, {
        draftId: `edit_${id}`,
        mode: 'edit',
        setId: Number(id),
        title,
        description,
        categoryId,
        visibility,
        termLang,
        defLang,
        tags,
        sourceType,
        cards: cleanCards,
      });
      return;
    }

    const hasContent =
      Boolean(title.trim() || description.trim()) ||
      cleanCards.some((c) => c.term.trim() || c.definition.trim() || c.imageUrl || c.termImageUrl || c.defImageUrl);

    if (!hasContent) {
      removeSetDraft(userIdKey, activeDraftId);
      return;
    }

    upsertSetDraft(userIdKey, {
      draftId: activeDraftId,
      mode: 'create',
      setId: null,
      title,
      description,
      categoryId,
      visibility,
      termLang,
      defLang,
      tags,
      sourceType,
      cards: cleanCards,
    });
  }, [
    isEditMode,
    id,
    draftHydrated,
    loadingPage,
    activeDraftId,
    userIdKey,
    title,
    description,
    categoryId,
    visibility,
    termLang,
    defLang,
    tags,
    sourceType,
    cards,
  ]);

  useEffect(() => {
    let active = true;
    flashcardApi
      .explore()
      .then((res) => {
        if (!active) return;
        const cats = res?.data?.categories;
        if (Array.isArray(cats)) {
          setCategories(cats);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (isEditMode || !prefillData) return;
    const normalized = normalizePrefillData(prefillData);
    if (!normalized) return;

    setTitle(normalized.title);
    setDescription(normalized.description);
    setCategoryId(normalized.categoryId);
    setVisibility(normalized.visibility);
    setTermLang(normalized.termLang);
    setDefLang(normalized.defLang);
    setTags(normalized.tags);
    setSourceType(normalized.sourceType);
    setCards(normalized.cards);
    setPrefillBannerVisible(true);
  }, [isEditMode, prefillData]);

  useEffect(() => {
    if (!isEditMode) return;
    let active = true;

    const loadSetForEdit = async () => {
      setLoadingPage(true);
      setErrorMsg('');
      setAccessDenied(false);
      try {
        const res = await flashcardApi.getSetById(id);
        if (!active) return;
        const set = res?.data;
        if (!set) {
          setErrorMsg('Không tìm thấy học phần.');
          return;
        }

        const isAdmin = user?.role === 'ADMIN';
        if (!set.ownerView && !isAdmin) {
          setAccessDenied(true);
          return;
        }

        const serverData = {
          title: set.title || '',
          description: set.description || '',
          categoryId: set.category?.id ? String(set.category.id) : '',
          visibility: set.visibility || 'PUBLIC',
          termLang: set.termLang || 'en',
          defLang: set.defLang || 'vi',
          tags: Array.isArray(set.tags) ? set.tags : [],
          sourceType: set.sourceType || 'MANUAL',
          cards:
            Array.isArray(set.cards) && set.cards.length > 0
              ? set.cards.map((c) => {
                  const media = parseCardMedia(c);
                  return createDraftCard({
                    id: c.id,
                    term: media.termImageUrl && !media.hasTermText ? '' : (c.term || ''),
                    definition: media.defImageUrl && !media.hasDefText ? '' : (c.definition || ''),
                    hint: c.hint || '',
                    imageUrl: media.imageUrl || '',
                    imageSide: media.imageSide,
                    termImageUrl: media.termImageUrl || '',
                    defImageUrl: media.defImageUrl || '',
                    audioUrl: c.audioUrl || '',
                    conceptTag: c.conceptTag || '',
                  });
                })
              : [createDraftCard()],
        };

        editOriginalDataRef.current = serverData;
        editBaselineRef.current = serializeEditorSnapshot(serverData);
        setActiveDraftId(`edit_${id}`);
        setShareToken(set.shareToken || '');

        const savedEditDraft = getSetDraftById(userIdKey, `edit_${id}`);
        if (savedEditDraft && hasDraftContent(savedEditDraft)) {
          setTitle(savedEditDraft.title || '');
          setDescription(savedEditDraft.description || '');
          setCategoryId(savedEditDraft.categoryId || '');
          setVisibility(savedEditDraft.visibility || 'PUBLIC');
          setTermLang(savedEditDraft.termLang || 'en');
          setDefLang(savedEditDraft.defLang || 'vi');
          setTags(Array.isArray(savedEditDraft.tags) ? savedEditDraft.tags : []);
          setSourceType(savedEditDraft.sourceType || 'MANUAL');
          setCards(
            Array.isArray(savedEditDraft.cards) && savedEditDraft.cards.length > 0
              ? savedEditDraft.cards.map((c) => createDraftCard(c))
              : [createDraftCard()]
          );
          setDraftToastOpen(true);
        } else {
          setTitle(serverData.title);
          setDescription(serverData.description);
          setCategoryId(serverData.categoryId);
          setVisibility(serverData.visibility);
          setTermLang(serverData.termLang);
          setDefLang(serverData.defLang);
          setTags(serverData.tags);
          setSourceType(serverData.sourceType);
          setCards(serverData.cards);
        }
        setDraftHydrated(true);
      } catch (err) {
        if (!active) return;
        if (err?.code === 'FORBIDDEN' || err?.status === 403) {
          setAccessDenied(true);
        } else {
          setErrorMsg(extractApiErrorMessage(err, 'Không thể tải dữ liệu học phần để chỉnh sửa.'));
        }
      } finally {
        if (active) setLoadingPage(false);
      }
    };

    loadSetForEdit();
    return () => {
      active = false;
    };
  }, [id, isEditMode, user?.role]);

  const filledCardsCount = useMemo(
    () => cards.filter((c) => c.term.trim() || c.definition.trim()).length,
    [cards]
  );

  useEffect(() => {
    const handleKeyDown = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 'f') {
        e.preventDefault();
        setSearchOpen(true);
        setTimeout(() => bottomSearchInputRef.current?.focus(), 0);
      } else if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 'a') {
        e.preventDefault();
        setAutoSuggestEnabled((p) => !p);
      } else if (e.key === 'Escape') {
        if (shortcutsOpen) setShortcutsOpen(false);
        if (searchOpen) {
          setSearchFilterOpen(false);
          setSearchOpen(false);
        }
      }
    };
    const handleClickOutside = (e) => {
      if (shortcutsRef.current && !shortcutsRef.current.contains(e.target)) {
        setShortcutsOpen(false);
      }
      if (searchFilterRef.current && !searchFilterRef.current.contains(e.target)) {
        setSearchFilterOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [searchOpen, shortcutsOpen]);

  const displayedCards = useMemo(() => {
    const rawQuery = cardSearchQuery.trim();
    if (!rawQuery) {
      return cards.map((card, index) => ({ card, index }));
    }
    const escaped = rawQuery.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const flags = searchMatchCase ? 'u' : 'iu';
    const matcher = searchWholeWord
      ? new RegExp(`(^|[^\\p{L}\\p{N}_])${escaped}(?=$|[^\\p{L}\\p{N}_])`, flags)
      : new RegExp(escaped, flags);

    return cards
      .map((card, index) => ({ card, index }))
      .filter(({ card }) => {
        const fields = [card.term || '', card.definition || '', card.hint || ''];
        return fields.some((text) => matcher.test(text));
      });
  }, [cards, cardSearchQuery, searchWholeWord, searchMatchCase]);

  // Card handlers
  const handleCardChange = (index, field, value) => {
    dirtySinceSaveRef.current = true;
    setCards((prev) =>
      prev.map((c, i) => (i === index ? { ...c, [field]: value } : c))
    );
    if (field === 'imageUrl' || field === 'termImageUrl' || field === 'defImageUrl' || field === 'audioUrl') {
      triggerAutoSaveFeedback(true);
    }
  };

  const handleApplySuggestion = (index, suggestion, typedSide) => {
    setCards((prev) =>
      prev.map((c, i) => {
        if (i !== index) return c;
        if (typedSide === 'term') {
          return {
            ...c,
            term: suggestion.term,
            termHtml: '',
          };
        }
        return {
          ...c,
          definition: suggestion.definition,
          definitionHtml: '',
        };
      })
    );
    triggerAutoSaveFeedback(true);
  };

  const handleAddCard = () => {
    setCards((prev) => [...prev, createDraftCard()]);
  };

  const handleInsertAfter = (index) => {
    setCards((prev) => {
      const next = [...prev];
      next.splice(index + 1, 0, createDraftCard());
      return next;
    });
  };

  const handleDeleteCard = (index) => {
    if (cards.length <= 1) return;
    setCards((prev) => prev.filter((_, i) => i !== index));
    triggerAutoSaveFeedback(true);
  };

  const handlePointerDragStart = (e, startIndex) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    const list = cardsRef.current;
    if (list.length <= 1) return;
    e.preventDefault();

    const CARD_GAP = 22;
    const DRAG_ACTIVATION_PX = 5;
    const scrollAtStart = window.scrollY;
    const rects = list.map((c) => {
      const el = cardRowRefs.current[c.clientKey];
      if (!el) return { top: 0, height: 160 };
      const r = el.getBoundingClientRect();
      return { top: r.top + scrollAtStart, height: r.height };
    });

    const draggedRect = rects[startIndex];
    if (!draggedRect) return;

    const draggedHeight = draggedRect.height + CARD_GAP;
    const listTopDocY = rects[0].top;
    const lastRect = rects[rects.length - 1];
    const listBottomDocY = lastRect.top + lastRect.height;

    dragSessionRef.current = {
      fromIdx: startIndex,
      targetIdx: startIndex,
      originDocY: e.clientY + scrollAtStart,
      startClientY: e.clientY,
      lastClientY: e.clientY,
      activated: false,
      draggedHeight,
      fromHeight: draggedRect.height,
      minOffsetY: listTopDocY - draggedRect.top,
      maxOffsetY: listBottomDocY - (draggedRect.top + draggedRect.height),
      rects,
      rafId: null,
    };

    const updateDragPosition = () => {
      const session = dragSessionRef.current;
      if (!session || !session.activated) return;

      const rawOffsetY = session.lastClientY + window.scrollY - session.originDocY;
      const offsetY = Math.max(session.minOffsetY, Math.min(session.maxOffsetY, rawOffsetY));
      const fromRect = session.rects[session.fromIdx];
      const dragTop = fromRect.top + offsetY;
      const dragBottom = dragTop + fromRect.height;

      let nextTarget = session.fromIdx;
      if (offsetY < 0) {
        for (let i = session.fromIdx - 1; i >= 0; i -= 1) {
          const midY = session.rects[i].top + session.rects[i].height * 0.5;
          if (dragTop < midY) {
            nextTarget = i;
          } else {
            break;
          }
        }
      } else if (offsetY > 0) {
        for (let i = session.fromIdx + 1; i < session.rects.length; i += 1) {
          const midY = session.rects[i].top + session.rects[i].height * 0.5;
          if (dragBottom > midY) {
            nextTarget = i;
          } else {
            break;
          }
        }
      }

      session.targetIdx = nextTarget;
      setPointerDrag({
        fromIdx: session.fromIdx,
        targetIdx: nextTarget,
        offsetY,
        draggedHeight: session.draggedHeight,
        fromHeight: session.fromHeight,
      });
    };

    const autoScrollTick = () => {
      const session = dragSessionRef.current;
      if (!session || !session.activated) return;

      const EDGE_TOP = 140;
      const EDGE_BOTTOM = 130;
      const clientY = session.lastClientY;
      const vh = window.innerHeight;
      const maxScrollY = Math.max(0, document.documentElement.scrollHeight - vh);
      let delta = 0;

      if (clientY < EDGE_TOP && window.scrollY > 0) {
        const ratio = Math.min(1, (EDGE_TOP - clientY) / EDGE_TOP);
        delta = -(Math.round(ratio * 18) + 4);
      } else if (clientY > vh - EDGE_BOTTOM && window.scrollY < maxScrollY) {
        const ratio = Math.min(1, (clientY - (vh - EDGE_BOTTOM)) / EDGE_BOTTOM);
        delta = Math.round(ratio * 18) + 4;
      }

      if (delta !== 0) {
        const prevY = window.scrollY;
        window.scrollBy(0, delta);
        if (window.scrollY !== prevY) {
          updateDragPosition();
        }
      }

      session.rafId = window.requestAnimationFrame(autoScrollTick);
    };

    const onPointerMove = (moveEvent) => {
      const session = dragSessionRef.current;
      if (!session) return;
      session.lastClientY = moveEvent.clientY;

      if (!session.activated) {
        if (Math.abs(moveEvent.clientY - session.startClientY) < DRAG_ACTIVATION_PX) {
          return;
        }
        session.activated = true;
        document.body.style.userSelect = 'none';
        document.body.style.cursor = 'grabbing';
        session.rafId = window.requestAnimationFrame(autoScrollTick);
      }
      updateDragPosition();
    };

    const onDragScroll = () => {
      updateDragPosition();
    };

    const onPointerEnd = () => {
      const session = dragSessionRef.current;
      if (session?.rafId) {
        window.cancelAnimationFrame(session.rafId);
      }
      dragSessionRef.current = null;
      if (session && session.activated && session.targetIdx !== session.fromIdx) {
        const { fromIdx, targetIdx } = session;
        setCards((prev) => {
          const next = [...prev];
          const [moved] = next.splice(fromIdx, 1);
          next.splice(targetIdx, 0, moved);
          return next;
        });
        triggerAutoSaveFeedback(true);
      }
      setPointerDrag(null);
      document.body.style.userSelect = '';
      document.body.style.cursor = '';
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('scroll', onDragScroll);
      window.removeEventListener('pointerup', onPointerEnd);
      window.removeEventListener('pointercancel', onPointerEnd);
    };

    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('scroll', onDragScroll, { passive: true });
    window.addEventListener('pointerup', onPointerEnd);
    window.addEventListener('pointercancel', onPointerEnd);
  };

  const handleSwapAllTermsAndDefs = () => {
    if (swapping) return;
    setSwapping(true);
    if (swapTimerRef.current) clearTimeout(swapTimerRef.current);
    swapTimerRef.current = setTimeout(() => {
      setSwapping(false);
    }, 550);

    setCards((prev) =>
      prev.map((c) => ({
        ...c,
        term: c.definition,
        definition: c.term,
        termHtml: c.definitionHtml || '',
        definitionHtml: c.termHtml || '',
        imageSide: c.imageSide === 'term' ? 'definition' : 'term',
      }))
    );
    setTermLang(defLang);
    setDefLang(termLang);
    triggerAutoSaveFeedback(true);
  };

  const handleConfirmDelete = async () => {
    if (isEditMode) {
      setDeleting(true);
      try {
        await flashcardApi.deleteSet(id);
        setDeleteModalOpen(false);
        navigate('/library', { state: { toast: 'Đã xóa học phần.' } });
      } catch (err) {
        setErrorMsg(extractApiErrorMessage(err, 'Không thể xóa học phần.'));
        setDeleteModalOpen(false);
      } finally {
        setDeleting(false);
      }
      return;
    }

    setTitle('');
    setDescription('');
    setCards([createDraftCard(), createDraftCard()]);
    setShowValidationErrors(false);
    setErrorMsg('');
    setDraftToastOpen(false);
    try {
      localStorage.removeItem(draftStorageKey);
    } catch {}
    setDeleteModalOpen(false);
  };

  const mergeImportedCards = (incomingCards, { replaceExisting = false } = {}) => {
    const newDrafts = incomingCards.map((item) =>
      createDraftCard({
        term: item.term || '',
        definition: item.definition || '',
        hint: item.hint || '',
      })
    );

    if (replaceExisting) {
      setCards(newDrafts.length > 0 ? newDrafts : [createDraftCard()]);
      return;
    }

    setCards((prev) => {
      const hasOnlyBlankPlaceholders = prev.every(
        (c) => !c.term.trim() && !c.definition.trim() && !c.imageUrl
      );
      return hasOnlyBlankPlaceholders ? newDrafts : [...prev, ...newDrafts];
    });
  };

  const handleBulkImport = (importedCards, options) => {
    mergeImportedCards(importedCards, options);
    if (!isEditMode && sourceType === 'MANUAL') {
      setSourceType('IMPORT');
    }
    triggerAutoSaveFeedback(true);
  };

  const handleOcrImport = (extractedCards) => {
    mergeImportedCards(extractedCards, { replaceExisting: false });
    if (!isEditMode && sourceType === 'MANUAL') {
      setSourceType('OCR');
    }
    triggerAutoSaveFeedback(true);
  };

  const toggleSelectCardKey = (clientKey) => {
    setSelectedCardKeys((prev) =>
      prev.includes(clientKey) ? prev.filter((k) => k !== clientKey) : [...prev, clientKey]
    );
  };

  const isBlankEditorCard = (c) =>
    !c?.term?.trim() &&
    !c?.definition?.trim() &&
    !c?.imageUrl?.trim() &&
    !c?.termImageUrl?.trim() &&
    !c?.defImageUrl?.trim() &&
    !c?.audioUrl?.trim() &&
    !(c?.mcOptions || []).some((opt) => opt && opt.trim());

  const applyDetectedAiLanguages = () => {
    if (!termLang && pendingAiLanguages.termLang) {
      setTermLang(pendingAiLanguages.termLang);
      rememberSelectedLanguage(pendingAiLanguages.termLang);
    }
    if (!defLang && pendingAiLanguages.defLang) {
      setDefLang(pendingAiLanguages.defLang);
      rememberSelectedLanguage(pendingAiLanguages.defLang);
    }
  };

  const handleSmartAssistGenerated = (generatedCards, meta = {}) => {
    const incoming = generatedCards || [];
    const nextModified = {};
    const nextNew = [];
    const selectedOrder = cards
      .filter((c) => selectedCardKeys.includes(c.clientKey))
      .map((c) => c.clientKey);

    incoming.forEach((item, idx) => {
      const targetIdx = typeof item.targetIndex === 'number' ? item.targetIndex : null;
      let targetCard = null;
      if (targetIdx !== null && targetIdx >= 0 && targetIdx < cards.length) {
        targetCard = cards[targetIdx];
      } else if (selectedOrder.length > 0 && idx < selectedOrder.length) {
        const fallbackKey = selectedOrder[idx];
        targetCard = cards.find((c) => c.clientKey === fallbackKey) || null;
      }

      if (targetCard?.clientKey) {
        nextModified[targetCard.clientKey] = {
          term: item.term ?? targetCard.term,
          definition: item.definition ?? targetCard.definition,
          imageUrl: item.imageUrl || targetCard.imageUrl || '',
        };
        return;
      }

      nextNew.push({
        tempId: `ai_${Date.now()}_${idx}_${Math.random().toString(36).slice(2, 7)}`,
        term: item.term || '',
        definition: item.definition || '',
        imageUrl: item.imageUrl || '',
      });
    });

    if (meta?.detectedTermLang || meta?.detectedDefLang) {
      setPendingAiLanguages({
        termLang: meta.detectedTermLang || '',
        defLang: meta.detectedDefLang || '',
      });
    }

    if (Object.keys(nextModified).length > 0) {
      setPendingModifiedByKey((prev) => ({ ...prev, ...nextModified }));
      setSelectedCardKeys([]);
    }
    if (nextNew.length > 0) {
      setPendingAiCards((prev) => [...prev, ...nextNew]);
    }
  };

  const handleAcceptModifiedCard = (clientKey) => {
    const mod = pendingModifiedByKey[clientKey];
    if (!mod) return;
    setCards((prev) =>
      prev.map((c) =>
        c.clientKey === clientKey
          ? {
              ...c,
              term: mod.term,
              termHtml: '',
              definition: mod.definition,
              definitionHtml: '',
              ...(mod.imageUrl ? { imageUrl: mod.imageUrl } : {}),
            }
          : c
      )
    );
    setPendingModifiedByKey((prev) => {
      const next = { ...prev };
      delete next[clientKey];
      return next;
    });
    applyDetectedAiLanguages();
    triggerAutoSaveFeedback(true);
  };

  const handleDiscardModifiedCard = (clientKey) => {
    setPendingModifiedByKey((prev) => {
      const next = { ...prev };
      delete next[clientKey];
      return next;
    });
  };

  const handleAcceptSingleAiCard = (tempId) => {
    const target = pendingAiCards.find((c) => c.tempId === tempId);
    if (!target) return;
    const acceptedDraft = createDraftCard({
      term: target.term,
      definition: target.definition,
      imageUrl: target.imageUrl || '',
      imageSide: 'definition',
    });
    setCards((prev) => (prev.every(isBlankEditorCard) ? [acceptedDraft] : [...prev, acceptedDraft]));
    setPendingAiCards((prev) => {
      const next = prev.filter((c) => c.tempId !== tempId);
      if (next.length === 0 && Object.keys(pendingModifiedByKey).length === 0) {
        setPendingAiLanguages({ termLang: '', defLang: '' });
      }
      return next;
    });
    applyDetectedAiLanguages();
    triggerAutoSaveFeedback(true);
  };

  const handleDiscardSingleAiCard = (tempId) => {
    setPendingAiCards((prev) => {
      const next = prev.filter((c) => c.tempId !== tempId);
      if (next.length === 0 && Object.keys(pendingModifiedByKey).length === 0) {
        setPendingAiLanguages({ termLang: '', defLang: '' });
      }
      return next;
    });
  };

  const handleAcceptAllAiCards = () => {
    const modEntries = Object.entries(pendingModifiedByKey);
    if (modEntries.length === 0 && pendingAiCards.length === 0) return;

    const acceptedNewDrafts = pendingAiCards.map((target) =>
      createDraftCard({
        term: target.term,
        definition: target.definition,
        imageUrl: target.imageUrl || '',
        imageSide: 'definition',
      })
    );

    setCards((prev) => {
      if (modEntries.length === 0 && acceptedNewDrafts.length > 0 && prev.every(isBlankEditorCard)) {
        return acceptedNewDrafts;
      }
      const updated = prev.map((c) => {
        const mod = pendingModifiedByKey[c.clientKey];
        if (!mod) return c;
        return {
          ...c,
          term: mod.term,
          termHtml: '',
          definition: mod.definition,
          definitionHtml: '',
          ...(mod.imageUrl ? { imageUrl: mod.imageUrl } : {}),
        };
      });
      return [...updated, ...acceptedNewDrafts];
    });
    applyDetectedAiLanguages();
    setPendingModifiedByKey({});
    setPendingAiCards([]);
    setPendingAiLanguages({ termLang: '', defLang: '' });
    setSelectedCardKeys([]);
    triggerAutoSaveFeedback(true);
  };

  const handleDiscardAllAiCards = () => {
    setPendingModifiedByKey({});
    setPendingAiCards([]);
    setPendingAiLanguages({ termLang: '', defLang: '' });
  };

  const totalPendingAiCount =
    pendingAiCards.length + Object.keys(pendingModifiedByKey).length;
  const hideBlankCardsForAiReview =
    pendingAiCards.length > 0 &&
    cards.length > 0 &&
    cards.every(isBlankEditorCard) &&
    Object.keys(pendingModifiedByKey).length === 0;

  useEffect(() => {
    if (termLang && defLang && langErrorMsg) {
      setLangErrorMsg('');
    }
  }, [termLang, defLang, langErrorMsg]);

  const saveSet = async (afterAction = 'save') => {
    setErrorMsg('');
    setLangErrorMsg('');

    const trimmedTitle = title.trim();
    const nonBlankCards = cards.filter(
      (c) => c.term.trim() || c.definition.trim() || c.imageUrl?.trim() || c.termImageUrl?.trim() || c.defImageUrl?.trim()
    );
    const cardsToSave = nonBlankCards.length > 0 ? nonBlankCards : cards;

    if (!trimmedTitle) {
      setShowValidationErrors(true);
      setErrorMsg('Vui lòng nhập tiêu đề cho học phần.');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    if (!termLang || !defLang) {
      setShowValidationErrors(true);
      setLangErrorMsg('Bạn cần chọn ngôn ngữ cho thuật ngữ và định nghĩa để tạo học phần.');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    if (cardsToSave.length === 0) {
      setShowValidationErrors(true);
      setErrorMsg('Học phần cần có ít nhất 1 thẻ.');
      return;
    }

    const payloadCards = cardsToSave.map((c, idx) => {
      const termImg = c.termImageUrl || (c.imageSide === 'term' ? c.imageUrl : '') || '';
      const defImg = c.defImageUrl || (c.imageSide !== 'term' ? c.imageUrl : '') || '';
      const encodedImageUrl = encodeCardImages(termImg, defImg);
      return {
        ...(c.id ? { id: c.id } : {}),
        term: c.term.trim() || '...',
        definition: c.definition.trim() || '...',
        ...(c.hint?.trim() ? { hint: c.hint.trim() } : {}),
        ...(encodedImageUrl ? { imageUrl: encodedImageUrl } : {}),
        ...(c.audioUrl?.trim() ? { audioUrl: c.audioUrl.trim() } : {}),
        ...(c.conceptTag?.trim() ? { conceptTag: c.conceptTag.trim() } : {}),
        orderIndex: idx,
      };
    });

    const basePayload = {
      title: trimmedTitle,
      description: description.trim() || null,
      categoryId: categoryId ? Number(categoryId) : null,
      visibility,
      termLang: termLang || 'en',
      defLang: defLang || 'vi',
      tags,
      cards: payloadCards,
    };

    setSavingMode(afterAction);
    try {
      const res = isEditMode
        ? await flashcardApi.updateSet(id, { ...basePayload, regenerateShareToken })
        : await flashcardApi.createSet({ ...basePayload, sourceType });

      const savedId = res?.data?.id || id;
      removeSetDraft(userIdKey, isEditMode ? `edit_${id}` : activeDraftId);
      if (afterAction === 'study' && savedId) {
        navigate(`/sets/${savedId}`);
      } else {
        navigate('/library', {
          state: {
            toast: isEditMode
              ? `Đã lưu thay đổi cho "${trimmedTitle}".`
              : `Đã tạo học phần "${trimmedTitle}" thành công!`,
          },
        });
      }
    } catch (err) {
      setErrorMsg(extractApiErrorMessage(err, 'Không thể lưu học phần. Vui lòng thử lại.'));
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } finally {
      setSavingMode(null);
    }
  };

  if (loadingPage) {
    return (
      <MainLayout hideSidebar>
        <div className="min-h-[60vh] flex flex-col items-center justify-center gap-3 text-sm font-semibold text-[#586380] dark:text-[#A8B1D1]">
          <Loader2 className="w-7 h-7 animate-spin text-[#4255FF]" />
          Đang tải trình soạn thảo...
        </div>
      </MainLayout>
    );
  }

  if (accessDenied) {
    return (
      <MainLayout hideSidebar>
        <div className="max-w-lg mx-auto px-4 py-20 text-center">
          <div className="bg-white dark:bg-[#202140] rounded-2xl border border-[#EDEFF4] dark:border-[#2E3856] p-8 shadow-sm space-y-4">
            <div className="w-12 h-12 rounded-2xl bg-rose-50 dark:bg-rose-900/25 text-rose-600 dark:text-rose-400 flex items-center justify-center mx-auto">
              <ShieldAlert className="w-6 h-6" />
            </div>
            <h2 className="text-xl font-extrabold text-[#282E3E] dark:text-white">
              Không có quyền chỉnh sửa
            </h2>
            <p className="text-sm text-[#586380] dark:text-[#A8B1D1]">
              Chỉ tác giả sở hữu học phần hoặc Quản trị viên mới có thể chỉnh sửa.
            </p>
            <Link
              to="/library"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#4255FF] hover:bg-[#3545E0] text-white text-sm font-bold transition"
            >
              <ArrowLeft className="w-4 h-4" />
              Quay lại Thư viện
            </Link>
          </div>
        </div>
      </MainLayout>
    );
  }

  const visMeta = VISIBILITY_META[visibility] || VISIBILITY_META.PUBLIC;
  const VisIcon = visMeta.icon;
  const selectedCategoryName = categories.find((c) => String(c.id) === String(categoryId))?.name;

  const handleDiscardDraftAndReset = () => {
    if (isEditMode && editOriginalDataRef.current) {
      removeSetDraft(userIdKey, `edit_${id}`);
      const orig = editOriginalDataRef.current;
      setTitle(orig.title);
      setDescription(orig.description);
      setCategoryId(orig.categoryId);
      setVisibility(orig.visibility);
      setTermLang(orig.termLang);
      setDefLang(orig.defLang);
      setTags(orig.tags);
      setSourceType(orig.sourceType);
      setCards(orig.cards.map((c) => createDraftCard(c)));
      setShowValidationErrors(false);
      setErrorMsg('');
      setDraftToastOpen(false);
      return;
    }

    setActiveDraftId(`create_${Date.now()}`);
    setTitle('');
    setDescription('');
    setCategoryId('');
    setVisibility('PUBLIC');
    setTermLang('');
    setDefLang('');
    setTags([]);
    setSourceType('MANUAL');
    setCards([createDraftCard(), createDraftCard()]);
    setShowValidationErrors(false);
    setErrorMsg('');
    setDraftToastOpen(false);
  };

  return (
    <MainLayout hideSidebar stickyHeader={false}>
      {/* Sticky Top Title & Action Bar (pins to top-0 when MainLayout header scrolls away) */}
      <div
        className={`sticky top-0 z-30 bg-white/95 dark:bg-[#0A082D]/95 backdrop-blur-md transition-all ${
          isScrolled ? 'border-b border-[#EDEFF4] dark:border-[#2E3856] shadow-xs' : ''
        }`}
      >
        <div className="w-full max-w-[1448px] mx-auto px-3 sm:px-[28px] py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            {isEditMode && fromChatbot ? (
              <button
                type="button"
                onClick={() => navigate(`/sets/${id}`)}
                className="inline-flex items-center text-left text-[#4252FB] hover:text-[#3342DB] dark:text-[#8B98FF] dark:hover:text-[#A8B1FF] font-hurme text-[16px] font-semibold leading-[24px] transition-colors cursor-pointer"
              >
                <ChevronLeft className="w-[18px] h-[18px] shrink-0" strokeWidth={2.5} />
                <span className="ml-2">Trở về học phần</span>
              </button>
            ) : (
              <h1 className="text-[20px] sm:text-[22px] font-extrabold tracking-tight text-[#282E3E] dark:text-white">
                {isEditMode ? 'Chỉnh sửa học phần' : 'Tạo một học phần mới'}
              </h1>
            )}
            {langErrorMsg && (
              <p className="mt-1 text-[13.5px] font-bold text-[#C81E32] dark:text-rose-400">
                {langErrorMsg}
              </p>
            )}
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              disabled={savingMode !== null || totalPendingAiCount > 0}
              onClick={() => saveSet('save')}
              className="h-10 px-5 rounded-full bg-[#EDEFFF] hover:bg-[#DFE3FF] dark:bg-[#202140] dark:hover:bg-[#2E3856] disabled:opacity-45 disabled:cursor-not-allowed text-[#4255FF] dark:text-[#9AA7FF] text-sm font-bold inline-flex items-center gap-2 transition"
            >
              {savingMode === 'save' && <Loader2 className="w-4 h-4 animate-spin" />}
              {isEditMode ? 'Lưu' : 'Tạo'}
            </button>

            <button
              type="button"
              disabled={savingMode !== null || totalPendingAiCount > 0}
              onClick={() => saveSet('study')}
              className="h-10 px-5 rounded-full bg-[#4255FF] hover:bg-[#3545E0] disabled:opacity-45 disabled:cursor-not-allowed text-white text-sm font-bold inline-flex items-center gap-2 shadow-sm transition"
            >
              {savingMode === 'study' && <Loader2 className="w-4 h-4 animate-spin" />}
              {isEditMode ? 'Lưu và ôn luyện' : 'Tạo và ôn luyện'}
            </button>
          </div>
        </div>
      </div>

      <div className={`w-full max-w-[1448px] mx-auto px-3 sm:px-[28px] pt-1 ${smartAssistOpen ? 'pb-44' : 'pb-24'}`}>
        {/* Visibility Pill Row (mb-7 = 28px gap down to Title textbox) */}
        <div className="mb-7 flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => setAccessModalOpen(true)}
            className="inline-flex items-center gap-1.5 h-8 px-3.5 rounded-full bg-[#F6F7FB] hover:bg-[#EDEFF4] dark:bg-[#202140] dark:hover:bg-[#2E3856] border border-transparent focus:outline-none focus:border-[#94A1FF] focus:ring-1 focus:ring-[#94A1FF]/35 text-[13.5px] font-bold text-[#586380] dark:text-[#A8B1D1] transition"
          >
            <VisIcon className="w-4 h-4 text-[#586380] dark:text-[#A8B1D1]" />
            <span>{visMeta.label}</span>
          </button>

          {autoSaveLabel && (
            <span className="text-[13.5px] font-bold text-[#939BB4] dark:text-[#7E87A3] transition-opacity duration-200">
              {autoSaveLabel}
            </span>
          )}
        </div>

        {/* AI Chatbot Prefill Banner */}
        {prefillBannerVisible && (
          <div className="mb-5 p-3.5 rounded-xl bg-[#EDEFFF] dark:bg-[#202140] border border-[#4255FF]/25 flex items-start justify-between gap-3">
            <div className="flex items-start gap-2.5">
              <Sparkles className="w-4 h-4 text-[#4255FF] shrink-0 mt-0.5" />
              <p className="text-xs sm:text-sm font-semibold text-[#282E3E] dark:text-[#E2E8F0]">
                Đã điền sẵn dữ liệu từ AI Chatbot — hãy rà soát và bấm <strong>Tạo</strong> để lưu.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setPrefillBannerVisible(false)}
              className="p-1 rounded-full text-[#586380] hover:bg-white/60 dark:hover:bg-[#2E3856]"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Error Banner */}
        {errorMsg && (
          <div className="mb-5 p-3.5 rounded-xl bg-rose-50 dark:bg-rose-900/25 border border-rose-200 dark:border-rose-800/50 text-sm font-semibold text-rose-700 dark:text-rose-300 flex items-center gap-2.5">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* Title & Description Inputs — h-[55px] (+3px), rounded-[8px], thicker 2px focus border */}
        <div className="mb-7 space-y-[12px]">
          <div className="relative h-[55px]">
            <label
              htmlFor="set-editor-title"
              className={`pointer-events-none absolute left-4 transition-all duration-150 ${
                titleFocused || title.length > 0
                  ? 'top-[7px] text-[11px] font-bold leading-tight text-[#586380] dark:text-[#A8B1D1]'
                  : 'top-1/2 -translate-y-1/2 text-[15px] font-semibold text-[#586380] dark:text-[#A8B1D1]'
              }`}
            >
              Tiêu đề
            </label>
            <input
              id="set-editor-title"
              type="text"
              maxLength={200}
              value={title}
              onFocus={() => setTitleFocused(true)}
              onBlur={() => {
                setTitleFocused(false);
                triggerAutoSaveFeedback();
              }}
              onChange={(e) => {
                dirtySinceSaveRef.current = true;
                setTitle(e.target.value);
              }}
              placeholder={
                titleFocused ? 'Nhập tiêu đề, ví dụ "Sinh học - Chương 22: Tiến hóa"' : ''
              }
              className={`w-full h-[55px] px-4 rounded-[8px] border-2 text-[15px] font-semibold text-[#282E3E] dark:text-white placeholder:text-[#939BB4] dark:placeholder:text-[#7E87A3] outline-none transition-all ${
                titleFocused || title.length > 0 ? 'pt-[21px] pb-[6px]' : 'py-0'
              } ${
                showValidationErrors && !title.trim()
                  ? 'bg-white dark:bg-[#171836] border-rose-500'
                  : titleFocused
                  ? 'bg-white dark:bg-[#171836] border-[#94A1FF]'
                  : 'bg-[#F6F7FB] hover:bg-[#F1F3F9] dark:bg-[#202140] dark:hover:bg-[#25274B] border-transparent'
              }`}
            />
          </div>

          <input
            id="set-editor-description"
            type="text"
            value={description}
            onBlur={() => triggerAutoSaveFeedback()}
            onChange={(e) => {
              dirtySinceSaveRef.current = true;
              setDescription(e.target.value);
            }}
            placeholder="Thêm mô tả..."
            className="w-full h-[55px] px-4 rounded-[8px] bg-[#F6F7FB] hover:bg-[#F1F3F9] focus:bg-[#F6F7FB] dark:bg-[#202140] dark:hover:bg-[#25274B] dark:focus:bg-[#202140] border-2 border-transparent focus:border-[#94A1FF] text-[15px] font-semibold text-[#282E3E] dark:text-white placeholder:text-[#939BB4] dark:placeholder:text-[#7E87A3] outline-none transition-all"
          />
        </div>

        {/* Quizlet Action Toolbar Row (mb-[27px] when review banner is visible, else mb-7 = 28px) */}
        <div
          className={`${
            totalPendingAiCount > 0 ? 'mb-[27px]' : 'mb-7'
          } flex flex-wrap items-center justify-between gap-3`}
        >
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => setBulkModalOpen(true)}
              className="inline-flex items-center gap-1.5 h-10 px-4 rounded-full bg-[#F6F7FB] hover:bg-[#EDEFF4] dark:bg-[#202140] dark:hover:bg-[#2E3856] text-[13px] font-bold text-[#586380] dark:text-[#A8B1D1] transition"
            >
              <Plus className="w-4 h-4 text-[#586380] dark:text-[#A8B1D1]" />
              <span>Nhập</span>
            </button>

            {/* Tạm ẩn nút Quét ảnh OCR — giữ nguyên state, modal và chức năng */}
            {false && (
            <button
              type="button"
              onClick={() => setOcrModalOpen(true)}
              className="inline-flex items-center gap-2 h-10 px-4 rounded-full bg-[#F6F7FB] hover:bg-[#EDEFF4] dark:bg-[#202140] dark:hover:bg-[#2E3856] text-[13px] font-bold text-[#586380] dark:text-[#A8B1D1] transition"
            >
              <svg
                viewBox="0 0 24 24"
                className="w-[17px] h-[17px] text-[#586380] dark:text-[#A8B1D1]"
                fill="none"
                aria-hidden="true"
              >
                <path
                  d="M4 8V6.2C4 5 5 4 6.2 4H8M16 4H17.8C19 4 20 5 20 6.2V8M20 16V17.8C20 19 19 20 17.8 20H16M8 20H6.2C5 20 4 19 4 17.8V16"
                  stroke="currentColor"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                />
                <path
                  d="M7.5 12H16.5"
                  stroke="currentColor"
                  strokeWidth="2.1"
                  strokeLinecap="round"
                />
                <path
                  d="M9 8.5H15M9 15.5H13.2"
                  stroke="currentColor"
                  strokeWidth="1.9"
                  strokeLinecap="round"
                  opacity="0.7"
                />
              </svg>
              <span>Quét ảnh OCR</span>
            </button>
            )}

            {!smartAssistOpen && (
              <button
                type="button"
                onClick={() => setSmartAssistOpen(true)}
                className="inline-flex items-center gap-2 h-10 px-4 rounded-full bg-[#F6F7FB] hover:bg-[#EDEFF4] dark:bg-[#202140] dark:hover:bg-[#2E3856] text-[13px] font-bold text-[#586380] dark:text-[#A8B1D1] transition"
              >
                <svg
                  viewBox="0 0 24 24"
                  className="w-[17px] h-[17px] text-[#586380] dark:text-[#A8B1D1]"
                  fill="none"
                  aria-hidden="true"
                >
                  <path
                    d="M12.5 3.2L14.2 8.8L19.8 10.5L14.2 12.2L12.5 17.8L10.8 12.2L5.2 10.5L10.8 8.8L12.5 3.2Z"
                    stroke="currentColor"
                    strokeWidth="1.9"
                    strokeLinejoin="round"
                  />
                  <path
                    d="M19 15.5L19.7 17.8L22 18.5L19.7 19.2L19 21.5L18.3 19.2L16 18.5L18.3 17.8L19 15.5Z"
                    fill="currentColor"
                  />
                  <path
                    d="M5.5 3.5L6.05 5.2L7.75 5.75L6.05 6.3L5.5 8L4.95 6.3L3.25 5.75L4.95 5.2L5.5 3.5Z"
                    fill="currentColor"
                  />
                </svg>
                <span>Trợ lý thông minh</span>
              </button>
            )}
          </div>

          {/* Right Controls: Gợi ý (Material pill switch) + Search + Swap (Lật) + Keyboard + Red Delete */}
          <div className="flex items-center gap-[15px]">
            <button
              type="button"
              role="switch"
              aria-checked={autoSuggestEnabled}
              onClick={() => setAutoSuggestEnabled((p) => !p)}
              title="Bật/tắt gợi ý từ vựng khi đang gõ"
              className="inline-flex items-center gap-[14px] mr-1 cursor-pointer select-none focus:outline-none"
            >
              <span className="text-[14px] font-bold text-[#282E3E] dark:text-white">
                Gợi ý
              </span>
              <span
                className={`relative w-[34px] h-[16px] rounded-full transition-colors inline-flex items-center ${
                  autoSuggestEnabled
                    ? 'bg-[#C8CEFF] dark:bg-[#3A466B]'
                    : 'bg-[#D9DDE8] dark:bg-[#2E3856]'
                }`}
              >
                <span
                  className={`w-[22px] h-[22px] rounded-full transition-all duration-200 ${
                    autoSuggestEnabled
                      ? 'translate-x-[15px] bg-[#4255FF] shadow-[0_2px_6px_rgba(66,85,255,0.45)]'
                      : '-translate-x-[3px] bg-white border border-[#C8CEDE] shadow-[0_1px_4px_rgba(40,46,62,0.18)]'
                  }`}
                />
              </span>
            </button>

            <button
              type="button"
              onClick={() => setSearchOpen((p) => !p)}
              title="Tìm thẻ (Ctrl + Shift + F)"
              aria-label="Tìm thẻ"
              className={`w-[38px] h-[38px] rounded-full flex items-center justify-center transition ${
                searchOpen
                  ? 'bg-[#EDEFFF] text-[#4255FF] dark:bg-[#2E3856] dark:text-[#8E9BFF]'
                  : 'bg-[#F6F7FB] hover:bg-[#EDEFF4] dark:bg-[#202140] dark:hover:bg-[#2E3856] text-[#586380] dark:text-[#A8B1D1]'
              }`}
            >
              <Search className="w-[19px] h-[19px]" strokeWidth={2.3} />
            </button>

            <button
              type="button"
              disabled={swapping}
              onClick={handleSwapAllTermsAndDefs}
              title="Lật Thuật ngữ ↔ Định nghĩa"
              aria-label="Lật thuật ngữ và định nghĩa"
              className={`w-[38px] h-[38px] rounded-full flex items-center justify-center transition-colors duration-200 ${
                swapping
                  ? 'bg-[#F6F7FB] dark:bg-[#202140] text-[#C5CBD8] dark:text-[#4E5A80] opacity-65 cursor-default'
                  : 'bg-[#F6F7FB] hover:bg-[#EDEFF4] dark:bg-[#202140] dark:hover:bg-[#2E3856] text-[#586380] dark:text-[#A8B1D1]'
              }`}
            >
              <ArrowLeftRight className="w-[19px] h-[19px]" strokeWidth={2.3} />
            </button>

            {/* Keyboard Shortcuts Button + Quizlet-style Popover (always flush to right viewport edge) */}
            <div className="relative" ref={shortcutsRef}>
              <button
                ref={shortcutsBtnRef}
                type="button"
                onClick={() => {
                  setShortcutsOpen((prev) => {
                    const next = !prev;
                    if (next) {
                      if (window.scrollY > 72 && shortcutsBtnRef.current) {
                        const rect = shortcutsBtnRef.current.getBoundingClientRect();
                        const viewTop = Math.round(rect.bottom + 10);
                        shortcutsAnchorDocTopRef.current = viewTop + window.scrollY;
                        setShortcutsViewportTop(viewTop);
                      } else {
                        shortcutsAnchorDocTopRef.current = 12 + window.scrollY;
                        setShortcutsViewportTop(12);
                      }
                    }
                    return next;
                  });
                }}
                title="Phím tắt bàn phím"
                aria-label="Phím tắt bàn phím"
                aria-expanded={shortcutsOpen}
                className={`w-[38px] h-[38px] rounded-full flex items-center justify-center transition ${
                  shortcutsOpen
                    ? 'bg-[#F6F7FB] dark:bg-[#2E3856] ring-2 ring-[#94A1FF] text-[#586380] dark:text-white'
                    : 'bg-[#F6F7FB] hover:bg-[#EDEFF4] dark:bg-[#202140] dark:hover:bg-[#2E3856] text-[#586380] dark:text-[#A8B1D1]'
                }`}
              >
                <svg
                  viewBox="0 0 26 18"
                  className="w-[23px] h-[16px]"
                  fill="none"
                  aria-hidden="true"
                >
                  <rect
                    x="1.2"
                    y="1.2"
                    width="23.6"
                    height="15.6"
                    rx="2.6"
                    stroke="currentColor"
                    strokeWidth="2.1"
                  />
                  <rect x="4.8" y="5" width="2.2" height="2" rx="0.5" fill="currentColor" />
                  <rect x="8.8" y="5" width="2.2" height="2" rx="0.5" fill="currentColor" />
                  <rect x="12.8" y="5" width="2.2" height="2" rx="0.5" fill="currentColor" />
                  <rect x="16.8" y="5" width="2.2" height="2" rx="0.5" fill="currentColor" />
                  <rect x="20" y="5" width="1.6" height="2" rx="0.5" fill="currentColor" />
                  <rect x="4.8" y="8.4" width="2.2" height="2" rx="0.5" fill="currentColor" />
                  <rect x="8.8" y="8.4" width="2.2" height="2" rx="0.5" fill="currentColor" />
                  <rect x="12.8" y="8.4" width="2.2" height="2" rx="0.5" fill="currentColor" />
                  <rect x="16.8" y="8.4" width="2.2" height="2" rx="0.5" fill="currentColor" />
                  <rect x="7.8" y="12" width="10.4" height="1.9" rx="0.8" fill="currentColor" />
                </svg>
              </button>

              {shortcutsOpen && (
                <div
                  ref={shortcutsPanelRef}
                  style={{ top: `${shortcutsViewportTop}px` }}
                  className="fixed right-4 w-[min(368px,calc(100vw-2rem))] rounded-[16px] bg-white dark:bg-[#171836] border border-[#EDEFF4] dark:border-[#2E3856] shadow-[0_14px_40px_rgba(26,29,40,0.16)] divide-y divide-[#EDEFF4] dark:divide-[#2E3856] z-[60]"
                >
                  {EDITOR_SHORTCUTS.map((item) => (
                    <div
                      key={item.label}
                      className="px-4 py-[10px] flex items-center justify-between gap-[23px]"
                    >
                      <div className="min-w-0 text-center flex-1">
                        <p className="text-[13px] font-bold text-[#1A1D28] dark:text-white leading-tight">
                          {item.label}
                        </p>
                        {item.sub && (
                          <p className="text-[11px] font-medium text-[#939BB4] dark:text-[#7E87A3] mt-0.5 leading-tight">
                            {item.sub}
                          </p>
                        )}
                      </div>

                      <div className="flex items-center justify-center gap-1 shrink-0 min-w-[126px]">
                        {item.rawJoin
                          ? item.keys.map((k, kIdx) =>
                              k === '/' ? (
                                <span
                                  key={`${item.label}-${kIdx}`}
                                  className="text-[11px] font-semibold text-[#586380]"
                                >
                                  /
                                </span>
                              ) : (
                                <React.Fragment key={`${item.label}-${kIdx}`}>
                                  {kIdx === 1 && (
                                    <span className="text-[11px] font-semibold text-[#586380]">
                                      +
                                    </span>
                                  )}
                                  <kbd className="min-w-[22px] h-[22px] px-1.5 rounded-[5px] bg-white dark:bg-[#202140] border-[1.5px] border-[#939BB4] dark:border-[#5A678D] text-[11px] font-semibold text-[#586380] dark:text-[#CBD5E1] inline-flex items-center justify-center">
                                    {k}
                                  </kbd>
                                </React.Fragment>
                              )
                            )
                          : item.keys.map((k, kIdx) => (
                              <React.Fragment key={`${item.label}-${kIdx}`}>
                                {kIdx > 0 && (
                                  <span className="text-[11px] font-semibold text-[#586380]">
                                    +
                                  </span>
                                )}
                                <kbd className="min-w-[22px] h-[22px] px-1.5 rounded-[5px] bg-white dark:bg-[#202140] border-[1.5px] border-[#939BB4] dark:border-[#5A678D] text-[11px] font-semibold text-[#586380] dark:text-[#CBD5E1] inline-flex items-center justify-center">
                                  {k}
                                </kbd>
                              </React.Fragment>
                            ))}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => setDeleteModalOpen(true)}
              title={isEditMode ? 'Xóa học phần này' : 'Xóa học phần đang tạo'}
              aria-label="Xóa học phần"
              className="w-[38px] h-[38px] rounded-full bg-[#C81E32] hover:bg-[#A91829] text-white flex items-center justify-center transition"
            >
              <Trash2 className="w-[19px] h-[19px]" strokeWidth={2.3} />
            </button>
          </div>
        </div>

        {/* Yellow Review Banner right below Import toolbar (+2px vertical height, -1px above, -5px below) */}
        {totalPendingAiCount > 0 && (
          <div className="mb-[19px] px-5 pt-[16px] pb-[15px] rounded-xl bg-[#FFF9E6] dark:bg-[#3B341E] text-[14.5px] font-bold text-[#282E3E] dark:text-[#FFF8DC]">
            Xem lại các thẻ đã tạo trước khi thêm vào học phần của bạn. ({totalPendingAiCount} thẻ)
          </div>
        )}

        {/* Card Rows */}
        <div className="space-y-[22px]">
          {!hideBlankCardsForAiReview &&
            (displayedCards.length === 0 ? (
              <div className="py-12 text-center rounded-2xl bg-[#F6F7FB] dark:bg-[#202140] text-sm font-semibold text-[#586380] dark:text-[#A8B1D1]">
                Không tìm thấy thẻ nào khớp với "{cardSearchQuery}".
              </div>
            ) : (
              displayedCards.map(({ card, index }) => {
                const pendingMod = pendingModifiedByKey[card.clientKey];
                if (pendingMod) {
                  return (
                    <GeneratedCardReviewRow
                      key={`mod_${card.clientKey}`}
                      mode="modified"
                      card={pendingMod}
                      originalCard={card}
                      displayNumber={index + 1}
                      onAccept={() => handleAcceptModifiedCard(card.clientKey)}
                      onDiscard={() => handleDiscardModifiedCard(card.clientKey)}
                    />
                  );
                }

                const isRowDragging = pointerDrag !== null && pointerDrag.fromIdx === index;
                let siblingShiftY = 0;
                if (pointerDrag && !isRowDragging) {
                  if (index > pointerDrag.fromIdx && index <= pointerDrag.targetIdx) {
                    siblingShiftY = -pointerDrag.draggedHeight;
                  } else if (index < pointerDrag.fromIdx && index >= pointerDrag.targetIdx) {
                    siblingShiftY = pointerDrag.draggedHeight;
                  }
                }
                return (
                  <CardEditorRow
                    key={card.clientKey}
                    rowRef={(el) => {
                      if (el) cardRowRefs.current[card.clientKey] = el;
                      else delete cardRowRefs.current[card.clientKey];
                    }}
                    card={card}
                    index={index}
                    total={cards.length}
                    allCards={cards}
                    termLang={termLang}
                    defLang={defLang}
                    onChangeTermLang={setTermLang}
                    onChangeDefLang={setDefLang}
                    autoSuggestEnabled={autoSuggestEnabled}
                    isDragging={isRowDragging}
                    isAnyDragging={pointerDrag !== null}
                    dragOffsetY={isRowDragging ? pointerDrag.offsetY : siblingShiftY}
                    dragReservedHeight={isRowDragging ? pointerDrag.fromHeight : null}
                    showValidationErrors={showValidationErrors}
                    showSelectToggle={smartAssistOpen || totalPendingAiCount > 0}
                    isSelected={selectedCardKeys.includes(card.clientKey)}
                    onToggleSelect={toggleSelectCardKey}
                    onChange={handleCardChange}
                    onFieldCommit={() => triggerAutoSaveFeedback()}
                    onApplySuggestion={handleApplySuggestion}
                    onDelete={handleDeleteCard}
                    onInsertAfter={handleInsertAfter}
                    onPointerDragStart={handlePointerDragStart}
                  />
                );
              })
            ))}

          {/* Read-only AI-generated cards awaiting Accept or Discard */}
          {pendingAiCards.map((aiCard, aiIdx) => (
            <GeneratedCardReviewRow
              key={aiCard.tempId}
              card={aiCard}
              displayNumber={hideBlankCardsForAiReview ? aiIdx + 1 : cards.length + aiIdx + 1}
              onAccept={() => handleAcceptSingleAiCard(aiCard.tempId)}
              onDiscard={() => handleDiscardSingleAiCard(aiCard.tempId)}
            />
          ))}
        </div>

        {/* Centered Quizlet "Thêm thẻ" pill */}
        <div className="pt-7 flex justify-center">
          <button
            type="button"
            onClick={handleAddCard}
            className="h-11 px-8 rounded-full bg-[#F6F7FB] hover:bg-[#EDEFF4] dark:bg-[#202140] dark:hover:bg-[#2E3856] text-[14px] font-bold text-[#586380] dark:text-[#A8B1D1] shadow-[0_1px_4px_rgba(40,46,62,0.06)] transition"
          >
            Thêm thẻ
          </button>
        </div>
      </div>

      {/* Modals */}
      <BulkImportModal
        open={bulkModalOpen}
        onClose={() => setBulkModalOpen(false)}
        onImportCards={handleBulkImport}
      />

      <OcrScanModal
        open={ocrModalOpen}
        onClose={() => setOcrModalOpen(false)}
        defaultSourceLang={termLang}
        defaultTargetLang={defLang}
        onAddExtractedCards={handleOcrImport}
      />

      <AccessControlModal
        open={accessModalOpen}
        onClose={() => setAccessModalOpen(false)}
        visibility={visibility}
        onSaveVisibility={setVisibility}
        isEditMode={isEditMode}
        setId={id}
        shareToken={shareToken}
        regenerateShareToken={regenerateShareToken}
        setRegenerateShareToken={setRegenerateShareToken}
      />

      <DeleteSetConfirmModal
        open={deleteModalOpen}
        isEditMode={isEditMode}
        loading={deleting}
        onClose={() => setDeleteModalOpen(false)}
        onConfirm={handleConfirmDelete}
      />

      {/* Floating Quizlet-style Smart Assist Composer (pinned at bottom center when opened & no pending review) */}
      {smartAssistOpen && totalPendingAiCount === 0 && (
        <SmartAssistBar
          title={title}
          termLang={termLang}
          defLang={defLang}
          existingTerms={cards.map((c) => c.term).filter((t) => t && t.trim())}
          selectedCards={cards
            .map((c, idx) => ({ index: idx, clientKey: c.clientKey, term: c.term, definition: c.definition }))
            .filter((c) => selectedCardKeys.includes(c.clientKey))
            .map(({ index: idx, term, definition }) => ({ index: idx, term, definition }))}
          onGeneratedCards={handleSmartAssistGenerated}
          onClose={() => {
            setSmartAssistOpen(false);
            setSelectedCardKeys([]);
          }}
        />
      )}

      {/* Floating Review Action Bar ("Hủy tất cả" / "Chấp nhận tất cả (X)", equal-width wide buttons, h-40px) */}
      {totalPendingAiCount > 0 && (
        <div
          data-no-drag="true"
          className="fixed bottom-6 left-1/2 -translate-x-1/2 z-40 w-[min(770px,calc(100vw-2rem))] rounded-full bg-white dark:bg-[#1A1C3D] p-2 shadow-[0_12px_36px_rgba(30,38,60,0.18)] border border-[#EDEFF4] dark:border-[#2E3856] grid grid-cols-2 gap-2.5"
        >
          <button
            type="button"
            onClick={handleDiscardAllAiCards}
            className="w-full h-[40px] rounded-full bg-[#EDEFFF] hover:bg-[#DFE3FF] dark:bg-[#2E3468] dark:hover:bg-[#3A4280] text-[#4255FF] dark:text-[#9AA7FF] text-[14.5px] font-bold transition-colors whitespace-nowrap"
          >
            Hủy tất cả
          </button>
          <button
            type="button"
            onClick={handleAcceptAllAiCards}
            className="w-full h-[40px] rounded-full bg-[#4255FF] hover:bg-[#3545E0] text-white text-[14.5px] font-bold shadow-sm transition-colors whitespace-nowrap"
          >
            Chấp nhận tất cả ({totalPendingAiCount})
          </button>
        </div>
      )}

      {/* Floating Bottom Card Search Bar (widened +22px each side = 724px, Quizlet filter checkboxes popup) */}
      {searchOpen && (
        <div className="fixed bottom-5 left-1/2 -translate-x-1/2 z-40 w-[min(724px,calc(100vw-2rem))]">
          <div className="relative flex items-center h-[54px] px-4 gap-3 rounded-[14px] bg-white dark:bg-[#171836] border-2 border-[#EDEFF4] dark:border-[#2E3856] focus-within:border-[#94A1FF] dark:focus-within:border-[#6C7BFF] shadow-[0_10px_32px_rgba(26,29,40,0.16)] transition-colors">
            <Search
              className="w-5 h-5 text-[#586380] dark:text-[#A8B1D1] shrink-0"
              strokeWidth={2.2}
            />
            <input
              ref={bottomSearchInputRef}
              type="text"
              autoFocus
              value={cardSearchQuery}
              onChange={(e) => setCardSearchQuery(e.target.value)}
              placeholder="Tìm kiếm"
              className="flex-1 min-w-0 bg-transparent text-[15px] font-semibold text-[#282E3E] dark:text-white placeholder:font-semibold placeholder:text-[#939BB4] dark:placeholder:text-[#7E87A3] outline-none"
            />

            {cardSearchQuery.trim() && (
              <span className="text-xs font-bold text-[#939BB4] shrink-0">
                {displayedCards.length}/{cards.length}
              </span>
            )}

            <div ref={searchFilterRef} className="relative">
              <button
                type="button"
                onClick={() => setSearchFilterOpen((p) => !p)}
                title="Tùy chọn tìm kiếm"
                aria-label="Tùy chọn tìm kiếm"
                className={`w-9 h-9 rounded-full flex items-center justify-center transition ${
                  searchFilterOpen
                    ? 'border-2 border-[#94A1FF] bg-white dark:bg-[#202140] text-[#282E3E] dark:text-white'
                    : searchWholeWord || searchMatchCase
                      ? 'bg-[#EDEFFF] text-[#4255FF] dark:bg-[#2E3856] dark:text-[#8E9BFF]'
                      : 'text-[#282E3E] dark:text-[#E2E8F0] hover:bg-[#F6F7FB] dark:hover:bg-[#2E3856]'
                }`}
              >
                <SlidersHorizontal className="w-[18px] h-[18px]" strokeWidth={2.1} />
              </button>

              {searchFilterOpen && (
                <div className="absolute right-0 bottom-[calc(100%+12px)] w-[210px] rounded-2xl bg-white dark:bg-[#171836] border border-[#EDEFF4] dark:border-[#2E3856] shadow-[0_8px_28px_rgba(24,32,60,0.16)] py-3.5 px-4 space-y-3 z-50">
                  <label className="flex items-center gap-3 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={searchWholeWord}
                      onChange={(e) => setSearchWholeWord(e.target.checked)}
                      className="w-[18px] h-[18px] rounded-[4px] border-2 border-[#586380] accent-[#4255FF] cursor-pointer"
                    />
                    <span className="text-[14px] font-bold text-[#282E3E] dark:text-white">
                      Khớp toàn bộ từ
                    </span>
                  </label>

                  <label className="flex items-center gap-3 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={searchMatchCase}
                      onChange={(e) => setSearchMatchCase(e.target.checked)}
                      className="w-[18px] h-[18px] rounded-[4px] border-2 border-[#586380] accent-[#4255FF] cursor-pointer"
                    />
                    <span className="text-[14px] font-bold text-[#282E3E] dark:text-white">
                      Phân biệt hoa thường
                    </span>
                  </label>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => {
                setCardSearchQuery('');
                setSearchFilterOpen(false);
                setSearchOpen(false);
              }}
              title="Đóng tìm kiếm"
              aria-label="Đóng tìm kiếm"
              className="w-8 h-8 rounded-full flex items-center justify-center text-[#282E3E] dark:text-[#E2E8F0] hover:bg-[#F6F7FB] dark:hover:bg-[#2E3856] transition"
            >
              <X className="w-5 h-5" strokeWidth={2.1} />
            </button>
          </div>
        </div>
      )}

      {/* Bottom-right Restored Draft Toast */}
      {draftToastOpen && (
        <div className="fixed bottom-6 right-6 z-40 max-w-md w-[calc(100vw-3rem)] rounded-2xl bg-[#1F2437] text-white px-5 py-4 shadow-2xl border border-white/10 space-y-3">
          <p className="text-[14px] font-bold leading-snug">
            Chúng tôi đã khôi phục bản nháp gần nhất của bạn. Hãy tiếp tục tại điểm bạn đã tạm dừng!
          </p>
          <div className="flex items-center justify-end gap-4">
            <button
              type="button"
              onClick={handleDiscardDraftAndReset}
              className="text-[13px] font-bold text-white/90 hover:text-white transition"
            >
              Tạo học phần mới
            </button>
            <button
              type="button"
              onClick={() => setDraftToastOpen(false)}
              className="text-[13px] font-bold text-white hover:underline transition"
            >
              Tiếp tục sửa bản nháp
            </button>
          </div>
        </div>
      )}
    </MainLayout>
  );
}
