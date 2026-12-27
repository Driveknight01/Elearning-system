import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Check,
  Equal,
  Trash2,
  Plus,
  Mic,
  MicOff,
  Play,
  Square,
  ArrowLeftRight,
  ListPlus,
  ChevronUp,
  Bold,
  Italic,
  Underline,
} from 'lucide-react';
import InlineCardImagePicker from './InlineCardImagePicker';
import LanguagePickerPopover, { getLanguageLabel } from './LanguagePickerPopover';
import MathSymbolPicker from './MathSymbolPicker';
import RichCardField from './RichCardField';
import { findTypingSuggestions } from '../../data/wordSuggestions';
import flashcardApi from '../../api/flashcardApi';
import mediaApi from '../../api/mediaApi';

const HIGHLIGHT_OPTIONS = [
  {
    id: 'yellow',
    label: 'Vàng',
    dot: 'bg-[#FFCD1F] shadow-[0_2px_4px_rgba(255,205,31,0.35)]',
    execColor: '#FFF1D0',
    rgbMatch: 'rgb(255, 241, 208)',
  },
  {
    id: 'blue',
    label: 'Xanh dương',
    dot: 'bg-[#34A8F5] shadow-[0_2px_4px_rgba(52,168,245,0.35)]',
    execColor: '#B8E6FF',
    rgbMatch: 'rgb(184, 230, 255)',
  },
  {
    id: 'pink',
    label: 'Hồng',
    dot: 'bg-[#FA98F5] shadow-[0_2px_4px_rgba(250,152,245,0.38)]',
    execColor: '#FAD6FF',
    rgbMatch: 'rgb(250, 214, 255)',
  },
];

export default function CardEditorRow({
  card,
  index,
  total,
  allCards = [],
  termLang,
  defLang,
  onChangeTermLang,
  onChangeDefLang,
  autoSuggestEnabled,
  isDragging,
  isAnyDragging = false,
  dragOffsetY = 0,
  dragReservedHeight = null,
  showValidationErrors,
  showSelectToggle = false,
  isSelected = false,
  onToggleSelect,
  onChange,
  onFieldCommit,
  onApplySuggestion,
  onDelete,
  onInsertAfter,
  onPointerDragStart,
  rowRef,
}) {
  const [langMenu, setLangMenu] = useState(null); // 'term' | 'def' | null
  const [imagePickerSide, setImagePickerSide] = useState(null); // 'term' | 'definition' | null
  const [imagePreview, setImagePreview] = useState({
    open: false,
    expanded: false,
    fromTransform: 'translate3d(0, 0, 0) scale(0.2)',
  });
  const thumbImgRef = useRef(null);
  const previewCloseTimerRef = useRef(null);
  const [audioPanelSide, setAudioPanelSide] = useState(null); // 'term' | 'definition' | null
  const [micStatus, setMicStatus] = useState('idle'); // 'idle' | 'ready' | 'recording' | 'saving' | 'denied'
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const [recordedAudioBySide, setRecordedAudioBySide] = useState({
    term: '',
    definition: card.audioUrl || '',
  });
  const [recordedDurationBySide, setRecordedDurationBySide] = useState({
    term: 0,
    definition: 0,
  });
  const [isPlayingAudio, setIsPlayingAudio] = useState(false);
  const [playbackProgress, setPlaybackProgress] = useState(0); // 0..100
  const [micVolume, setMicVolume] = useState(0); // 0..1 live mic amplitude
  const mediaRecorderRef = useRef(null);
  const audioChunksRef = useRef([]);
  const recordingTimerRef = useRef(null);
  const recordingStartedAtRef = useRef(0);
  const audioContextRef = useRef(null);
  const volumeRafRef = useRef(null);
  const savingTimerRef = useRef(null);
  const playbackRafRef = useRef(null);
  const isHoldingRecordRef = useRef(false);
  const audioPlayerRef = useRef(null);
  const audioPanelSideRef = useRef(null);
  audioPanelSideRef.current = audioPanelSide;
  const lastAudioSideRef = useRef('term');
  const lastFocusedBeforeAudioRef = useRef('term');
  if (audioPanelSide) {
    lastAudioSideRef.current = audioPanelSide;
  }
  const [focusedField, setFocusedField] = useState(null); // 'term' | 'definition' | null
  const [pinnedSuggestionSide, setPinnedSuggestionSide] = useState(null); // keeps already-shown suggestions visible when clicking outside
  const [clearedSuggestionSide, setClearedSuggestionSide] = useState(null); // hides suggestions when user clears textbox to empty
  const [symbolPickerDismissed, setSymbolPickerDismissed] = useState(false);
  const [dropHoverSide, setDropHoverSide] = useState(null); // 'term' | 'definition' | null
  const [dropUploadingSide, setDropUploadingSide] = useState(null); // 'term' | 'definition' | null
  const [remoteSuggestions, setRemoteSuggestions] = useState({ side: null, query: '', items: [] });
  const [mcOpen, setMcOpen] = useState(
    () => Array.isArray(card.multipleChoiceOptions) && card.multipleChoiceOptions.some((o) => o?.trim())
  );
  const [selectionState, setSelectionState] = useState({
    bold: false,
    italic: false,
    underline: false,
    highlightId: null,
  });

  // Insert button hover (strictly on the gap between cards) + auto-hide after click
  const [gapHovered, setGapHovered] = useState(false);
  const [insertSuppressed, setInsertSuppressed] = useState(false);
  const hideTimerRef = useRef(null);
  const blurTimerRef = useRef(null);
  const termFieldRef = useRef(null);
  const defFieldRef = useRef(null);

  useEffect(() => {
    return () => {
      if (hideTimerRef.current) clearTimeout(hideTimerRef.current);
      if (blurTimerRef.current) clearTimeout(blurTimerRef.current);
      if (previewCloseTimerRef.current) clearTimeout(previewCloseTimerRef.current);
      if (recordingTimerRef.current) clearInterval(recordingTimerRef.current);
      if (volumeRafRef.current) cancelAnimationFrame(volumeRafRef.current);
      if (audioContextRef.current) {
        audioContextRef.current.close().catch(() => {});
        audioContextRef.current = null;
      }
      if (savingTimerRef.current) clearTimeout(savingTimerRef.current);
      if (playbackRafRef.current) cancelAnimationFrame(playbackRafRef.current);
      if (audioPlayerRef.current) {
        audioPlayerRef.current.pause();
        audioPlayerRef.current = null;
      }
    };
  }, []);

  const refreshSelectionState = useCallback(() => {
    const activeEl = focusedField === 'definition' ? defFieldRef.current : termFieldRef.current;
    if (!activeEl) return;
    const sel = window.getSelection();
    if (!sel || sel.rangeCount === 0 || !activeEl.contains(sel.anchorNode)) {
      setSelectionState({ bold: false, italic: false, underline: false, highlightId: null });
      return;
    }

    const hasInlineBold = () => {
      let cur = sel.anchorNode?.nodeType === Node.TEXT_NODE
        ? sel.anchorNode.parentElement
        : sel.anchorNode;
      while (cur && cur !== activeEl) {
        const tag = cur.tagName;
        const fw = cur.style?.fontWeight;
        if (tag === 'B' || tag === 'STRONG' || fw === 'bold' || Number(fw) >= 700) {
          return true;
        }
        cur = cur.parentElement;
      }
      return false;
    };

    try {
      const bold = hasInlineBold();
      const italic = document.queryCommandState('italic');
      const underline = document.queryCommandState('underline');
      const rawBg = (document.queryCommandValue('hiliteColor') || document.queryCommandValue('backColor') || '').toLowerCase();
      const matchedHl = HIGHLIGHT_OPTIONS.find(
        (h) => rawBg === h.rgbMatch || rawBg === h.execColor.toLowerCase()
      );
      setSelectionState({
        bold,
        italic,
        underline,
        highlightId: matchedHl?.id || null,
      });
    } catch {
      // Ignore queryCommandState errors on unsupported nodes
    }
  }, [focusedField]);

  useEffect(() => {
    if (!focusedField) return undefined;
    const onSelectionChange = () => refreshSelectionState();
    document.addEventListener('selectionchange', onSelectionChange);
    return () => document.removeEventListener('selectionchange', onSelectionChange);
  }, [focusedField, refreshSelectionState]);

  const closeImagePreview = useCallback(() => {
    setImagePreview((prev) => (prev.open ? { ...prev, expanded: false } : prev));
    if (previewCloseTimerRef.current) clearTimeout(previewCloseTimerRef.current);
    previewCloseTimerRef.current = setTimeout(() => {
      setImagePreview({
        open: false,
        expanded: false,
        src: '',
        fromTransform: 'translate3d(0, 0, 0) scale(0.2)',
      });
    }, 220);
  }, []);

  const openImagePreview = (src, imgEl = thumbImgRef.current) => {
    if (!src) return;
    if (previewCloseTimerRef.current) clearTimeout(previewCloseTimerRef.current);
    let fromTransform = 'translate3d(0, 0, 0) scale(0.2)';
    if (imgEl && typeof window !== 'undefined') {
      const rect = imgEl.getBoundingClientRect();
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const targetWidth = Math.min(920, vw * 0.82);
      const dx = rect.left + rect.width / 2 - vw / 2;
      const dy = rect.top + rect.height / 2 - vh / 2;
      const scale = Math.max(0.1, Math.min(0.35, rect.width / targetWidth));
      fromTransform = `translate3d(${Math.round(dx)}px, ${Math.round(dy)}px, 0) scale(${scale.toFixed(3)})`;
    }
    setImagePreview({ open: true, expanded: false, src, fromTransform });
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        setImagePreview((prev) => (prev.open ? { ...prev, expanded: true } : prev));
      });
    });
  };

  useEffect(() => {
    if (!imagePreview.open) return undefined;
    const handleEsc = (e) => {
      if (e.key === 'Escape') closeImagePreview();
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [imagePreview.open, closeImagePreview]);

  // Empty term/definition textboxes are allowed (fallback to "..." on flashcard display)
  const termInvalid = false;
  const defInvalid = false;
  const missingTermLang = showValidationErrors && !termLang;
  const missingDefLang = showValidationErrors && !defLang;

  const resolvedTermLangName = getLanguageLabel(termLang);
  const resolvedDefLangName = getLanguageLabel(defLang);
  const termLangLabel = resolvedTermLangName || 'Chọn ngôn ngữ';
  const defLangLabel = resolvedDefLangName || 'Chọn ngôn ngữ';

  const termPlaceholder = resolvedTermLangName
    ? `Nhập ${resolvedTermLangName}`
    : 'Nhập thuật ngữ';
  const defPlaceholder = resolvedDefLangName
    ? `Nhập ${resolvedDefLangName}`
    : 'Nhập định nghĩa';

  const activeImageSide = card.imageSide === 'term' ? 'term' : 'definition';
  const resolvedTermImg = card.termImageUrl || (activeImageSide === 'term' ? card.imageUrl : '') || '';
  const resolvedDefImg = card.defImageUrl || (activeImageSide === 'definition' ? card.imageUrl : '') || '';

  const setSideImageUrl = (targetSide, url) => {
    if (targetSide === 'term') {
      onChange(index, 'termImageUrl', url);
      onChange(index, 'imageUrl', url || resolvedDefImg);
      onChange(index, 'imageSide', url ? 'term' : 'definition');
    } else {
      onChange(index, 'defImageUrl', url);
      onChange(index, 'imageUrl', url || resolvedTermImg);
      onChange(index, 'imageSide', url ? 'definition' : (resolvedTermImg ? 'term' : 'definition'));
    }
  };

  // Fetch multilingual suggestions from Backend (prefix completion OR opposite-side definition/translation)
  useEffect(() => {
    if (!autoSuggestEnabled || audioPanelSide !== null || imagePickerSide !== null || mcOpen || isDragging) {
      setRemoteSuggestions({ side: null, query: '', sourceText: '', items: [] });
      setPinnedSuggestionSide(null);
      return undefined;
    }
    // If user clicked outside while suggestions are already shown, keep them pinned
    if (!focusedField) {
      return undefined;
    }
    if (clearedSuggestionSide === focusedField) {
      setRemoteSuggestions({ side: null, query: '', sourceText: '', items: [] });
      setPinnedSuggestionSide(null);
      return undefined;
    }
    const rawQuery = (focusedField === 'definition' ? card.definition : card.term) || '';
    const trimmed = rawQuery.trim();
    const oppositeRaw = (focusedField === 'definition' ? card.term : card.definition) || '';
    const oppositeTrimmed = oppositeRaw.trim();
    const activeLang = focusedField === 'definition' ? defLang || 'vi' : termLang || 'en';
    const oppositeLang = focusedField === 'definition' ? termLang || 'en' : defLang || 'vi';

    if ((!trimmed && !oppositeTrimmed) || activeLang === 'math' || activeLang === 'chem') {
      setRemoteSuggestions({ side: null, query: '', sourceText: '', items: [] });
      setPinnedSuggestionSide(null);
      return undefined;
    }

    let cancelled = false;
    const delayMs = trimmed ? 160 : 60;
    const timer = setTimeout(async () => {
      try {
        const res = await flashcardApi.getWordSuggestions({
          q: trimmed,
          lang: activeLang,
          side: focusedField,
          sourceText: oppositeTrimmed,
          sourceLang: oppositeTrimmed ? oppositeLang : '',
          limit: 3,
        });
        if (cancelled) return;
        const apiItems = (res?.data?.items || []).map((item) =>
          focusedField === 'definition'
            ? { term: item.pairedText || '', definition: item.text || '' }
            : { term: item.text || '', definition: item.pairedText || '' }
        );
        setRemoteSuggestions({
          side: focusedField,
          query: trimmed,
          sourceText: oppositeTrimmed,
          items: apiItems,
        });
        if (apiItems.length > 0) {
          setPinnedSuggestionSide(focusedField);
        }
      } catch {
        if (!cancelled) {
          setRemoteSuggestions({ side: focusedField, query: trimmed, sourceText: '', items: [] });
        }
      }
    }, delayMs);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [
    autoSuggestEnabled,
    focusedField,
    clearedSuggestionSide,
    audioPanelSide,
    imagePickerSide,
    mcOpen,
    isDragging,
    card.term,
    card.definition,
    termLang,
    defLang,
  ]);

  const termSuggestions = useMemo(() => {
    const showTerm = focusedField === 'term' || (!focusedField && pinnedSuggestionSide === 'term');
    if (!autoSuggestEnabled || !showTerm || clearedSuggestionSide === 'term' || audioPanelSide !== null || imagePickerSide !== null || mcOpen || isDragging) {
      return [];
    }
    const q = (card.term || '').trim();
    if (!q) return [];
    const seen = new Set();
    const merged = [];
    // Stale-while-revalidate: keep showing previous items for this side while next query loads (zero card flicker)
    const remoteList = remoteSuggestions.side === 'term' ? remoteSuggestions.items : [];
    const localList = q ? findTypingSuggestions(card.term, 'term', allCards, 3) : [];
    for (const item of [...remoteList, ...localList]) {
      const key = (item.term || '').trim().toLowerCase();
      if (!key || seen.has(key)) continue;
      seen.add(key);
      merged.push(item);
      if (merged.length >= 3) break;
    }
    return merged;
  }, [autoSuggestEnabled, focusedField, pinnedSuggestionSide, clearedSuggestionSide, audioPanelSide, imagePickerSide, mcOpen, isDragging, card.term, allCards, remoteSuggestions]);

  const defSuggestions = useMemo(() => {
    const showDef = focusedField === 'definition' || (!focusedField && pinnedSuggestionSide === 'definition');
    if (!autoSuggestEnabled || !showDef || clearedSuggestionSide === 'definition' || audioPanelSide !== null || imagePickerSide !== null || mcOpen || isDragging) {
      return [];
    }
    const q = (card.definition || '').trim();
    const opp = (card.term || '').trim();
    if (!q && !opp) return [];
    const seen = new Set();
    const merged = [];
    // Stale-while-revalidate: keep showing previous items for this side while next query loads (zero card flicker)
    const remoteList = remoteSuggestions.side === 'definition' ? remoteSuggestions.items : [];
    const localList = q ? findTypingSuggestions(card.definition, 'definition', allCards, 3) : [];
    for (const item of [...remoteList, ...localList]) {
      const key = (item.definition || '').trim().toLowerCase();
      if (!key || seen.has(key)) continue;
      seen.add(key);
      merged.push(item);
      if (merged.length >= 3) break;
    }
    return merged;
  }, [autoSuggestEnabled, focusedField, pinnedSuggestionSide, clearedSuggestionSide, audioPanelSide, imagePickerSide, mcOpen, isDragging, card.definition, card.term, allCards, remoteSuggestions]);

  const renderHighlightedSuggestion = (text, query) => {
    const q = (query || '').trim();
    if (!q) return text;
    const idx = text.toLowerCase().indexOf(q.toLowerCase());
    if (idx === -1) return text;
    return (
      <>
        {text.slice(0, idx)}
        <strong className="font-bold text-[#1A1D28] dark:text-white">
          {text.slice(idx, idx + q.length)}
        </strong>
        {text.slice(idx + q.length)}
      </>
    );
  };

  const stopAudioPlayback = useCallback(() => {
    if (playbackRafRef.current) {
      cancelAnimationFrame(playbackRafRef.current);
      playbackRafRef.current = null;
    }
    if (audioPlayerRef.current) {
      audioPlayerRef.current.pause();
      audioPlayerRef.current.currentTime = 0;
      audioPlayerRef.current = null;
    }
    setIsPlayingAudio(false);
    setPlaybackProgress(0);
  }, []);

  const stopVolumeMeter = useCallback(() => {
    if (volumeRafRef.current) {
      cancelAnimationFrame(volumeRafRef.current);
      volumeRafRef.current = null;
    }
    if (audioContextRef.current) {
      audioContextRef.current.close().catch(() => {});
      audioContextRef.current = null;
    }
    setMicVolume(0);
  }, []);

  const stopRecording = useCallback((showSaving = true) => {
    isHoldingRecordRef.current = false;
    stopVolumeMeter();
    if (recordingTimerRef.current) {
      clearInterval(recordingTimerRef.current);
      recordingTimerRef.current = null;
    }
    const wasRecording = mediaRecorderRef.current && mediaRecorderRef.current.state === 'recording';
    if (wasRecording) {
      mediaRecorderRef.current.stop();
      if (showSaving) {
        setMicStatus('saving');
        if (savingTimerRef.current) clearTimeout(savingTimerRef.current);
        savingTimerRef.current = setTimeout(() => {
          setMicStatus((prev) => (prev === 'saving' ? 'ready' : prev));
        }, 1000);
        return;
      }
    }
    setMicStatus((prev) => (prev === 'recording' ? 'ready' : prev));
  }, [stopVolumeMeter]);

  const startRecording = useCallback(async () => {
    isHoldingRecordRef.current = true;
    stopAudioPlayback();
    if (mediaRecorderRef.current && mediaRecorderRef.current.state === 'recording') return;
    if (!navigator.mediaDevices?.getUserMedia) {
      setMicStatus('denied');
      return;
    }
    if (savingTimerRef.current) {
      clearTimeout(savingTimerRef.current);
      savingTimerRef.current = null;
    }
    const targetSide = audioPanelSideRef.current || 'definition';
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      // If user released before getUserMedia resolved, abort cleanly
      if (!isHoldingRecordRef.current) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }
      const recorder = new MediaRecorder(stream);
      audioChunksRef.current = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) audioChunksRef.current.push(ev.data);
      };
      recorder.onstop = () => {
        const blob = new Blob(audioChunksRef.current, { type: 'audio/webm' });
        const url = URL.createObjectURL(blob);
        const elapsedSec = recordingStartedAtRef.current
          ? Math.max(0.25, (Date.now() - recordingStartedAtRef.current) / 1000)
          : 1;
        setRecordedAudioBySide((prev) => ({ ...prev, [targetSide]: url }));
        setRecordedDurationBySide((prev) => ({ ...prev, [targetSide]: elapsedSec }));
        onChange(index, 'audioUrl', url);
        stream.getTracks().forEach((t) => t.stop());
      };
      mediaRecorderRef.current = recorder;
      setRecordingSeconds(0);
      const startedAt = Date.now();
      recordingStartedAtRef.current = startedAt;
      recorder.start();
      setMicStatus('recording');

      // Live microphone volume meter via Web Audio AnalyserNode
      try {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (AudioCtx) {
          const ctx = new AudioCtx();
          const source = ctx.createMediaStreamSource(stream);
          const analyser = ctx.createAnalyser();
          analyser.fftSize = 256;
          analyser.smoothingTimeConstant = 0.65;
          source.connect(analyser);
          audioContextRef.current = ctx;
          const samples = new Uint8Array(analyser.fftSize);
          const updateVolume = () => {
            if (!audioContextRef.current) return;
            analyser.getByteTimeDomainData(samples);
            let sumSq = 0;
            for (let i = 0; i < samples.length; i += 1) {
              const centered = (samples[i] - 128) / 128;
              sumSq += centered * centered;
            }
            const rms = Math.sqrt(sumSq / samples.length);
            const normalized = Math.min(1, rms * 4.8);
            setMicVolume(normalized);
            volumeRafRef.current = requestAnimationFrame(updateVolume);
          };
          volumeRafRef.current = requestAnimationFrame(updateVolume);
        }
      } catch {
        // Fallback silently if AudioContext is unavailable
      }

      if (recordingTimerRef.current) clearInterval(recordingTimerRef.current);
      recordingTimerRef.current = setInterval(() => {
        setRecordingSeconds((Date.now() - startedAt) / 1000);
      }, 100);
    } catch {
      isHoldingRecordRef.current = false;
      setMicStatus('denied');
    }
  }, [index, onChange, stopAudioPlayback]);

  const handleMicHoldStart = (e) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    e.preventDefault();
    startRecording();
    const onWindowPointerUp = () => {
      window.removeEventListener('pointerup', onWindowPointerUp);
      window.removeEventListener('pointercancel', onWindowPointerUp);
      stopRecording(true);
    };
    window.addEventListener('pointerup', onWindowPointerUp);
    window.addEventListener('pointercancel', onWindowPointerUp);
  };

  const togglePlayRecordedAudio = (side) => {
    const url = recordedAudioBySide[side];
    if (!url) return;
    if (audioPlayerRef.current && isPlayingAudio) {
      stopAudioPlayback();
      return;
    }
    stopAudioPlayback();
    const audio = new Audio(url);
    audioPlayerRef.current = audio;
    setIsPlayingAudio(true);
    setPlaybackProgress(0);

    const fallbackDur = recordedDurationBySide[side] || 0;

    const tickProgress = () => {
      if (!audioPlayerRef.current) return;
      const rawDur = audioPlayerRef.current.duration;
      const dur = Number.isFinite(rawDur) && rawDur > 0 ? rawDur : fallbackDur;
      if (dur > 0) {
        setPlaybackProgress(Math.min(100, (audioPlayerRef.current.currentTime / dur) * 100));
      }
      if (!audioPlayerRef.current.paused && !audioPlayerRef.current.ended) {
        playbackRafRef.current = requestAnimationFrame(tickProgress);
      }
    };

    audio.onended = () => {
      setPlaybackProgress(100);
      setTimeout(() => stopAudioPlayback(), 120);
    };
    audio.onerror = () => stopAudioPlayback();
    audio
      .play()
      .then(() => {
        playbackRafRef.current = requestAnimationFrame(tickProgress);
      })
      .catch(() => stopAudioPlayback());
  };

  const deleteRecordedAudio = (side) => {
    stopAudioPlayback();
    setRecordedAudioBySide((prev) => ({ ...prev, [side]: '' }));
    setRecordedDurationBySide((prev) => ({ ...prev, [side]: 0 }));
    onChange(index, 'audioUrl', '');
  };

  const playSystemTtsAudio = (side) => {
    const text = (side === 'term' ? card.term : card.definition || '').trim();
    if (!text || typeof window === 'undefined' || !window.speechSynthesis) return;
    const langCode = side === 'term' ? termLang || 'en' : defLang || 'vi';
    const langMap = {
      en: 'en-US',
      vi: 'vi-VN',
      ja: 'ja-JP',
      zh: 'zh-CN',
      ko: 'ko-KR',
      fr: 'fr-FR',
      de: 'de-DE',
      es: 'es-ES',
    };
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = langMap[langCode] || 'en-US';
    window.speechSynthesis.speak(utter);
  };

  // Hold Shift + Spacebar to record / rerecord when audio drawer is open
  useEffect(() => {
    if (!audioPanelSide) return undefined;
    const handleKeyDown = (e) => {
      if (e.shiftKey && e.code === 'Space' && !e.repeat) {
        e.preventDefault();
        startRecording();
      }
    };
    const handleKeyUp = (e) => {
      if (e.code === 'Space' || e.key === 'Shift') {
        stopRecording(true);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, [audioPanelSide, startRecording, stopRecording]);

  const closeAudioPanel = useCallback(() => {
    stopRecording(false);
    stopAudioPlayback();
    setAudioPanelSide(null);
    setFocusedField(null);
    setLangMenu(null);
    termFieldRef.current?.blur();
    defFieldRef.current?.blur();
  }, [stopRecording, stopAudioPlayback]);

  const openAudioPanel = async (side) => {
    if (audioPanelSide) {
      // Second click on Mic icon: close audio drawer while keeping the formatting pill visible
      stopRecording(false);
      stopAudioPlayback();
      const restoreField = lastFocusedBeforeAudioRef.current || audioPanelSide || 'term';
      setAudioPanelSide(null);
      setFocusedField(restoreField);
      const targetEl = restoreField === 'definition' ? defFieldRef.current : termFieldRef.current;
      targetEl?.focus();
      return;
    }
    const targetSide = side || (focusedField === 'definition' ? 'definition' : 'term');
    lastFocusedBeforeAudioRef.current = focusedField || targetSide;
    setImagePickerSide(null);
    setLangMenu(null);
    setFocusedField(null);
    termFieldRef.current?.blur();
    defFieldRef.current?.blur();
    setAudioPanelSide(targetSide);

    if (!navigator.mediaDevices?.getUserMedia) {
      setMicStatus('denied');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      stream.getTracks().forEach((t) => t.stop());
      setMicStatus('ready');
    } catch {
      setMicStatus('denied');
    }
  };

  const handleFieldFocus = (field) => {
    if (blurTimerRef.current) clearTimeout(blurTimerRef.current);
    setSymbolPickerDismissed(false);
    setClearedSuggestionSide(null);
    if (pinnedSuggestionSide && pinnedSuggestionSide !== field) {
      setPinnedSuggestionSide(null);
    }
    setFocusedField(field);
    setTimeout(refreshSelectionState, 0);
  };

  const handleFieldBlur = (field) => {
    if (blurTimerRef.current) clearTimeout(blurTimerRef.current);
    onFieldCommit?.();
    blurTimerRef.current = setTimeout(() => {
      setFocusedField((prev) => (prev === field ? null : prev));
    }, 180);
  };

  const syncActiveFieldHtml = () => {
    const field = focusedField;
    const el = field === 'definition' ? defFieldRef.current : termFieldRef.current;
    if (!field || !el) return;
    const htmlKey = field === 'definition' ? 'definitionHtml' : 'termHtml';
    onChange(index, htmlKey, el.innerHTML);
  };

  const insertSymbolAtCaret = (side, symbol) => {
    const el = side === 'definition' ? defFieldRef.current : termFieldRef.current;
    const textKey = side === 'definition' ? 'definition' : 'term';
    const htmlKey = side === 'definition' ? 'definitionHtml' : 'termHtml';
    if (!el) return;
    el.focus();
    const sel = window.getSelection();
    if (!sel || sel.rangeCount === 0 || !el.contains(sel.anchorNode)) {
      const range = document.createRange();
      range.selectNodeContents(el);
      range.collapse(false);
      sel?.removeAllRanges();
      sel?.addRange(range);
    }
    const inserted = document.execCommand('insertText', false, symbol);
    if (!inserted) {
      const nextText = `${card[textKey] || ''}${symbol}`;
      onChange(index, textKey, nextText);
      return;
    }
    onChange(index, textKey, el.innerText.replace(/\r/g, ''));
    onChange(index, htmlKey, el.innerHTML);
  };

  const applyCommand = (command) => {
    const el = focusedField === 'definition' ? defFieldRef.current : termFieldRef.current;
    if (!el) return;
    el.focus();
    if (command === 'bold') {
      const sel = window.getSelection();
      const prevWeight = el.style.fontWeight;
      const wasBold = selectionState.bold;
      // Force computed weight to 400 and flush layout so Chromium never mistakes font-semibold (600) for already-bold
      el.style.setProperty('font-weight', '400', 'important');
      void el.offsetWidth;
      document.execCommand('styleWithCSS', false, false);
      document.execCommand('bold', false, null);
      if (prevWeight) {
        el.style.fontWeight = prevWeight;
      } else {
        el.style.removeProperty('font-weight');
      }
      // Strip any accidental font-weight: normal / 400 spans that Chromium injects on unbold
      el.querySelectorAll('span').forEach((span) => {
        const fw = span.style?.fontWeight;
        if (fw === 'normal' || fw === '400') {
          span.style.removeProperty('font-weight');
          if (!span.getAttribute('style') || !span.getAttribute('style').trim()) {
            span.replaceWith(...span.childNodes);
          }
        }
      });
      // Fallback: if user wanted bold on a non-empty selection and Chromium still didn't wrap in <b>, wrap explicitly
      if (!wasBold && sel && sel.rangeCount > 0 && !sel.isCollapsed && el.contains(sel.anchorNode)) {
        let cur = sel.anchorNode.nodeType === Node.TEXT_NODE ? sel.anchorNode.parentElement : sel.anchorNode;
        let insideBold = false;
        while (cur && cur !== el) {
          if (cur.tagName === 'B' || cur.tagName === 'STRONG') {
            insideBold = true;
            break;
          }
          cur = cur.parentElement;
        }
        if (!insideBold) {
          const range = sel.getRangeAt(0);
          const b = document.createElement('b');
          b.appendChild(range.extractContents());
          range.insertNode(b);
          const nextRange = document.createRange();
          nextRange.selectNodeContents(b);
          sel.removeAllRanges();
          sel.addRange(nextRange);
        }
      }
    } else {
      document.execCommand(command, false, null);
    }
    syncActiveFieldHtml();
    refreshSelectionState();
  };

  const handleCardImageDragOver = (e) => {
    if (!e.dataTransfer?.types?.includes('Files')) return;
    e.preventDefault();
    e.stopPropagation();
    e.dataTransfer.dropEffect = 'copy';
    const rect = e.currentTarget.getBoundingClientRect();
    const side = e.clientX < rect.left + rect.width / 2 ? 'term' : 'definition';
    if (dropHoverSide !== side) setDropHoverSide(side);
  };

  const handleCardImageDragLeave = (e) => {
    if (!e.currentTarget.contains(e.relatedTarget)) {
      setDropHoverSide(null);
    }
  };

  const handleCardImageDrop = async (e) => {
    if (!e.dataTransfer?.files?.length) {
      setDropHoverSide(null);
      return;
    }
    e.preventDefault();
    e.stopPropagation();
    const rect = e.currentTarget.getBoundingClientRect();
    const targetSide = e.clientX < rect.left + rect.width / 2 ? 'term' : 'definition';
    setDropHoverSide(null);

    const file = Array.from(e.dataTransfer.files).find((f) => f.type?.startsWith('image/'));
    if (!file) return;

    setDropUploadingSide(targetSide);
    try {
      const res = await mediaApi.uploadCardImage(file);
      if (res?.data?.url) {
        setSideImageUrl(targetSide, res.data.url);
      }
    } catch {
      // Ignore failed drop upload silently
    } finally {
      setDropUploadingSide(null);
    }
  };

  const applyHighlightColor = (hlOption) => {
    const el = focusedField === 'definition' ? defFieldRef.current : termFieldRef.current;
    if (!el) return;
    el.focus();
    const shouldClear = selectionState.highlightId === hlOption.id;
    document.execCommand('styleWithCSS', false, true);
    document.execCommand('hiliteColor', false, shouldClear ? 'transparent' : hlOption.execColor);
    syncActiveFieldHtml();
    refreshSelectionState();
  };

  const mcOptions =
    Array.isArray(card.multipleChoiceOptions) && card.multipleChoiceOptions.length === 3
      ? card.multipleChoiceOptions
      : ['', '', ''];
  const hasAllMcOptions = mcOptions.every((o) => Boolean(o && o.trim()));

  const handleMcOptionChange = (optIdx, val) => {
    const next = [...mcOptions];
    next[optIdx] = val;
    onChange(index, 'multipleChoiceOptions', next);
  };

  const handleRemoveMcOptions = () => {
    onChange(index, 'multipleChoiceOptions', ['', '', '']);
    setMcOpen(false);
  };

  const handleInsertClick = (e) => {
    e.stopPropagation();
    onInsertAfter(index);
    if (hideTimerRef.current) clearTimeout(hideTimerRef.current);
    hideTimerRef.current = setTimeout(() => {
      setInsertSuppressed(true);
    }, 1500);
  };

  const renderImageSlot = (side) => {
    const sideImgUrl = side === 'term' ? resolvedTermImg : resolvedDefImg;
    const hasImageOnThisSide = Boolean(sideImgUrl);
    const isPickerOpenHere = imagePickerSide === side;

    if (hasImageOnThisSide) {
      return (
        <div className="relative w-24 md:w-[82px] h-[62px] rounded-lg overflow-hidden bg-white dark:bg-[#171836] shrink-0">
          <img
            src={sideImgUrl}
            alt={card.term || `Ảnh thẻ ${index + 1}`}
            onClick={(e) => {
              e.stopPropagation();
              openImagePreview(sideImgUrl, e.currentTarget);
            }}
            className="w-full h-full object-cover cursor-zoom-in"
          />
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setSideImageUrl(side, '');
            }}
            title="Xóa ảnh"
            aria-label="Xóa ảnh thẻ"
            className="absolute top-1 right-[5px] w-8 h-8 rounded-full bg-[#F6F7FB]/95 hover:bg-[#EDEFF4] dark:bg-[#202140]/95 dark:hover:bg-[#2E3856] text-[#586380] dark:text-[#C4CCE8] shadow-sm flex items-center justify-center transition-colors"
          >
            <Trash2 className="w-4 h-4" strokeWidth={2.2} />
          </button>
        </div>
      );
    }

    return (
      <button
        type="button"
        onClick={() => {
          setAudioPanelSide(null);
          setImagePickerSide((prev) => (prev === side ? null : side));
        }}
        className={`group/img w-full md:w-[82px] h-[62px] rounded-lg flex flex-col items-center justify-center gap-1 transition shrink-0 ${
          isPickerOpenHere
            ? 'bg-[#EDEFF4] dark:bg-[#2E3856] border-2 border-transparent text-[#1A1D28] dark:text-white'
            : 'bg-white dark:bg-transparent border-2 border-dashed border-[#D3D9E5] dark:border-[#4A5680] text-[#1A1D28] dark:text-white'
        }`}
      >
        <svg
          viewBox="0 0 24 24"
          className="w-[22px] h-[22px] text-[#282E3E] dark:text-white group-hover/img:text-[#FFCD1F] transition-colors duration-150"
          fill="none"
          aria-hidden="true"
        >
          <rect
            x="3"
            y="3"
            width="18"
            height="18"
            rx="2.2"
            stroke="currentColor"
            strokeWidth="2.2"
          />
          <path
            d="M6.2 17.5L9.4 13.4C9.7 13.0 10.3 13.0 10.6 13.4L12.1 15.3L14.5 11.9C14.8 11.4 15.5 11.4 15.8 11.9L18.2 17.5H6.2Z"
            fill="currentColor"
          />
        </svg>
        <span className="text-[11.5px] font-bold text-[#1A1D28] dark:text-white leading-none">
          Hình ảnh
        </span>
      </button>
    );
  };

  const isCardActive = focusedField !== null || langMenu !== null || mcOpen || audioPanelSide !== null;
  const showInsertButton = gapHovered && !insertSuppressed;

  const handleCardPointerDown = (e) => {
    const target = e.target;
    if (!target) return;
    if (target.closest('[data-drag-handle="true"]')) {
      onPointerDragStart?.(e, index);
      return;
    }
    if (
      target.closest(
        'input, textarea, button, a, label, [contenteditable="true"], [role="textbox"], [data-no-drag="true"]'
      )
    ) {
      return;
    }
    // Keep current textbox focused (don't blur suggestions/multiple choice on simple whitespace click),
    // while dismissing the floating symbol dropdown so the language button underneath is accessible
    setSymbolPickerDismissed(true);
    e.preventDefault();
    onPointerDragStart?.(e, index);
  };

  return (
    <div
      ref={rowRef}
      style={
        isDragging
          ? {
              transform: `translate3d(0, ${dragOffsetY}px, 0)`,
              zIndex: 30,
              willChange: 'transform',
              ...(dragReservedHeight ? { minHeight: `${dragReservedHeight}px` } : {}),
            }
          : isAnyDragging
            ? {
                transform: `translate3d(0, ${dragOffsetY}px, 0)`,
                transition: 'transform 240ms cubic-bezier(0.2, 0, 0, 1)',
                willChange: 'transform',
              }
            : undefined
      }
      className={`group/row relative ${isDragging ? 'select-none' : ''} ${
        !isDragging && isCardActive ? 'z-20' : ''
      }`}
    >
      <div
        onPointerDown={handleCardPointerDown}
        className={`rounded-2xl bg-white dark:bg-[#202140] transition-shadow duration-200 ${
          isDragging
            ? 'border-0 dark:border dark:border-[#3D4870] shadow-[0_8px_28px_rgba(30,38,60,0.12),0_0_20px_rgba(30,38,60,0.08)] opacity-95 cursor-grabbing'
            : isSelected
              ? 'ring-[2px] ring-inset ring-[#4255FF] shadow-[0_0_24px_rgba(66,85,255,0.10),0_4px_16px_rgba(30,38,60,0.06)]'
              : termInvalid || defInvalid
                ? 'border border-rose-400 dark:border-rose-500 shadow-[0_0_24px_rgba(30,38,60,0.08),0_4px_16px_rgba(30,38,60,0.06)]'
                : 'border-0 dark:border dark:border-[#2E3856] shadow-[0_0_24px_rgba(30,38,60,0.08),0_4px_16px_rgba(30,38,60,0.06)] hover:shadow-[0_0_28px_rgba(30,38,60,0.10),0_6px_20px_rgba(30,38,60,0.08)]'
        }`}
      >
        {/* Top Row: Number (left) + Vertically & Horizontally Centered Formatting Pill (when active) + Drag & Delete (right) */}
        <div className="relative px-5 h-[60px] flex items-center justify-between gap-3">
          <span className="text-[14px] font-bold text-[#586380] dark:text-[#9AA3B8] min-w-[20px]">
            {index + 1}
          </span>

          {/* Truly Centered (H + V, nudged +4px down) Quizlet-style Warm Cream Formatting Pill */}
          <div
            className={`absolute left-1/2 top-[calc(50%+4px)] -translate-x-1/2 -translate-y-1/2 z-10 transition-all duration-200 flex items-center justify-center ${
              isCardActive
                ? 'opacity-100 scale-100 pointer-events-auto'
                : 'opacity-0 scale-95 pointer-events-none'
            }`}
          >
            <div
              onMouseDown={(e) => e.preventDefault()}
              className="inline-flex items-center h-[34px] gap-1.5 px-3.5 rounded-full bg-[#FFF8DC] dark:bg-[#2B2A4A]"
            >
              <button
                type="button"
                onClick={() => applyCommand('bold')}
                title="In đậm (Ctrl + B)"
                aria-label="In đậm"
                className={`w-[26px] h-[26px] rounded-[6px] flex items-center justify-center transition-colors ${
                  selectionState.bold
                    ? 'bg-[#D9DDE8] dark:bg-[#3A466B] text-[#282E3E] dark:text-white'
                    : 'text-[#586380] dark:text-[#C4CCE8] hover:bg-[#E2E5EE] dark:hover:bg-[#3A466B]'
                }`}
              >
                <Bold className="w-[16px] h-[16px]" strokeWidth={3.2} />
              </button>
              <button
                type="button"
                onClick={() => applyCommand('italic')}
                title="In nghiêng (Ctrl + I)"
                aria-label="In nghiêng"
                className={`w-[26px] h-[26px] rounded-[6px] flex items-center justify-center transition-colors ${
                  selectionState.italic
                    ? 'bg-[#D9DDE8] dark:bg-[#3A466B] text-[#282E3E] dark:text-white'
                    : 'text-[#586380] dark:text-[#C4CCE8] hover:bg-[#E2E5EE] dark:hover:bg-[#3A466B]'
                }`}
              >
                <Italic className="w-[16px] h-[16px]" strokeWidth={2.9} />
              </button>
              <button
                type="button"
                onClick={() => applyCommand('underline')}
                title="Gạch chân (Ctrl + U)"
                aria-label="Gạch chân"
                className={`w-[26px] h-[26px] rounded-[6px] flex items-center justify-center transition-colors ${
                  selectionState.underline
                    ? 'bg-[#D9DDE8] dark:bg-[#3A466B] text-[#282E3E] dark:text-white'
                    : 'text-[#586380] dark:text-[#C4CCE8] hover:bg-[#E2E5EE] dark:hover:bg-[#3A466B]'
                }`}
              >
                <Underline className="w-[16px] h-[16px]" strokeWidth={2.9} />
              </button>

              {/* 3 Highlight Color Dots (concentric inner cream ring on hover/active, exact 20px outer size) */}
              <div className="flex items-center gap-2.5 px-1.5">
                {HIGHLIGHT_OPTIONS.map((hl) => {
                  const selected = selectionState.highlightId === hl.id;
                  return (
                    <button
                      key={hl.id}
                      type="button"
                      onClick={() => applyHighlightColor(hl)}
                      title={`Tô sáng màu ${hl.label}`}
                      aria-label={`Tô sáng màu ${hl.label}`}
                      className={`group/dot relative w-[20px] h-[20px] rounded-full ${hl.dot} flex items-center justify-center transition-transform`}
                    >
                      <span
                        className={`w-[15px] h-[15px] rounded-full border-[2px] transition-colors duration-150 ${
                          selected
                            ? 'border-[#FFF8DC] dark:border-[#2B2A4A]'
                            : 'border-transparent group-hover/dot:border-[#FFF8DC] dark:group-hover/dot:border-[#2B2A4A]'
                        }`}
                      />
                    </button>
                  );
                })}
              </div>

              <span className="w-px h-[18px] bg-[#D5DAE6] dark:bg-[#3D4870] mx-1" />

              <button
                type="button"
                onClick={() => openAudioPanel(focusedField === 'definition' ? 'definition' : 'term')}
                title="Ghi âm phát âm (Ctrl + Shift + O)"
                aria-label="Ghi âm phát âm"
                className={`w-[28px] h-[28px] rounded-full flex items-center justify-center transition-all ${
                  audioPanelSide
                    ? 'ring-2 ring-[#94A1FF] bg-white/80 dark:bg-[#3A466B] text-[#282E3E] dark:text-white'
                    : 'text-[#586380] dark:text-[#C4CCE8] hover:bg-[#E2E5EE] dark:hover:bg-[#3A466B]'
                }`}
              >
                <Mic className="w-[16px] h-[16px]" strokeWidth={2.1} />
              </button>
            </div>
          </div>

          <div className="flex items-center gap-[8px] mr-[3px] translate-y-[2px]">
            {showSelectToggle && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onToggleSelect?.(card.clientKey);
                }}
                title={isSelected ? 'Bỏ chọn thẻ này' : 'Chọn thẻ để chỉnh sửa / dịch bằng AI'}
                aria-label={isSelected ? `Bỏ chọn thẻ ${index + 1}` : `Chọn thẻ ${index + 1}`}
                aria-pressed={isSelected}
                className="w-[36px] h-[36px] rounded-full flex items-center justify-center hover:bg-[#EDEFF4] dark:hover:bg-[#2E3856] transition-colors"
              >
                <span
                  className={`w-[18px] h-[18px] rounded-full flex items-center justify-center transition-colors ${
                    isSelected
                      ? 'bg-[#586380] dark:bg-[#8E9BFF] text-white'
                      : 'border-[1.8px] border-[#586380] dark:border-[#A8B1D1] bg-transparent'
                  }`}
                >
                  {isSelected && <Check className="w-[11px] h-[11px]" strokeWidth={3} />}
                </span>
              </button>
            )}

            <button
              type="button"
              data-drag-handle="true"
              title="Kéo lên / xuống để đổi thứ tự thẻ"
              aria-label={`Di chuyển thẻ ${index + 1}`}
              className={`w-8 h-8 rounded-full flex items-center justify-center text-[#282E3E] dark:text-[#E2E8F0] hover:bg-[#EDEFF4] dark:hover:bg-[#2E3856] transition-colors touch-none ${
                isDragging ? 'cursor-grabbing bg-[#EDEFF4] dark:bg-[#2E3856]' : 'cursor-grab'
              }`}
            >
              <Equal className="w-[18px] h-[18px]" strokeWidth={2.6} />
            </button>

            <button
              type="button"
              disabled={total <= 1}
              onClick={(e) => {
                e.stopPropagation();
                onDelete(index);
              }}
              title={total <= 1 ? 'Bộ thẻ cần ít nhất 1 thẻ' : 'Xóa thẻ này'}
              aria-label={`Xóa thẻ ${index + 1}`}
              className="w-8 h-8 rounded-full flex items-center justify-center text-[#586380] dark:text-[#A8B1D1] hover:text-[#282E3E] hover:bg-[#EDEFF4] dark:hover:text-white dark:hover:bg-[#2E3856] disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
            >
              <Trash2 className="w-[17px] h-[17px]" strokeWidth={2.3} />
            </button>
          </div>
        </div>

        {/* Main Body: Left Half [Image(Term) + Term Column] + Right Half [Def Column + Image(Def)] */}
        <div
          onDragEnter={handleCardImageDragOver}
          onDragOver={handleCardImageDragOver}
          onDragLeave={handleCardImageDragLeave}
          onDrop={handleCardImageDrop}
          className={`relative px-5 pt-2 flex flex-col md:flex-row items-stretch md:items-start gap-[21px] transition-all duration-200 ${
            isCardActive ? 'pb-[18px]' : 'pb-[20px]'
          }`}
        >
          {/* Left Half: Image (Term) + Term Input + Label + Suggestions */}
          <div className="relative flex-1 min-w-0 flex flex-col md:flex-row items-stretch md:items-start gap-[21px]">
            {/* Left Image Slot (Term side) */}
            {renderImageSlot('term')}

            {/* Term Input + Label + Autocomplete */}
            <div className="flex-1 min-w-0 relative">
              <div onMouseDown={() => setSymbolPickerDismissed(false)}>
                <RichCardField
                  fieldRef={termFieldRef}
                  value={card.term}
                  htmlValue={card.termHtml || ''}
                  placeholder={termPlaceholder}
                  onFocus={() => handleFieldFocus('term')}
                  onBlur={() => handleFieldBlur('term')}
                  onChangeText={(val) => {
                    onChange(index, 'term', val);
                    if (!val.trim()) {
                      setClearedSuggestionSide('term');
                      setPinnedSuggestionSide(null);
                      setRemoteSuggestions({ side: null, query: '', sourceText: '', items: [] });
                    } else if (clearedSuggestionSide === 'term') {
                      setClearedSuggestionSide(null);
                    }
                  }}
                  onChangeHtml={(html) => onChange(index, 'termHtml', html)}
                  className={
                    isDragging
                      ? 'bg-[#F6F7FB] dark:bg-[#171836] border-transparent !text-[#7D869E] dark:!text-[#9AA3B8]'
                      : termInvalid
                        ? 'bg-white dark:bg-[#171836] border-rose-500'
                        : focusedField === 'term'
                          ? 'bg-white dark:bg-[#171836] border-[#94A1FF]'
                          : 'bg-[#F6F7FB] hover:bg-[#F1F3F9] dark:bg-[#171836] dark:hover:bg-[#1E2044] border-transparent'
                  }
                />
              </div>

              {focusedField === 'term' &&
                !symbolPickerDismissed &&
                (termLang === 'math' || termLang === 'chem') &&
                !isDragging && (
                <MathSymbolPicker
                  mode={termLang}
                  onSelectSymbol={(sym) => insertSymbolAtCaret('term', sym)}
                />
              )}

              <div className="mt-2 flex items-center justify-between gap-2 min-h-[18px]">
                <div className="flex items-center gap-2">
                  {missingTermLang ? (
                    <span className="text-[12px] font-bold text-[#C81E32] dark:text-rose-400">
                      Chọn ngôn ngữ thuật ngữ.
                    </span>
                  ) : (
                    <span className="text-[11px] font-bold uppercase tracking-wider text-[#939BB4] dark:text-[#7E87A3]">
                      Thuật ngữ
                      {focusedField === 'term' && card.term.length > 0 && ` (${card.term.length}/930)`}
                    </span>
                  )}
                </div>

                {(isCardActive || missingTermLang) && !isDragging && (
                  <div className="relative">
                    <button
                      type="button"
                      onMouseDown={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        setLangMenu((prev) => (prev === 'term' ? null : 'term'));
                      }}
                      className="text-[11px] font-extrabold uppercase tracking-wider text-[#4255FF] hover:text-[#2D3EE0] dark:text-[#8E9BFF] dark:hover:text-[#A8B4FF] transition-colors"
                    >
                      {termLangLabel}
                    </button>
                    {langMenu === 'term' && (
                      <LanguagePickerPopover
                        selectedCode={termLang}
                        activeLanguages={[termLang, defLang].filter(Boolean)}
                        onSelect={(code) => onChangeTermLang?.(code)}
                        onClose={() => setLangMenu(null)}
                      />
                    )}
                  </div>
                )}
              </div>

              {/* Inline Quizlet-style Suggestion Cards for Term (instantly replaced when audio, image picker, or MC drawer opens) */}
              {!audioPanelSide && !imagePickerSide && !mcOpen && (
                <div
                  className={`grid transition-[grid-template-rows,opacity,margin] duration-200 ease-out ${
                    termSuggestions.length > 0
                      ? 'grid-rows-[1fr] opacity-100 mt-[25px]'
                      : 'grid-rows-[0fr] opacity-0 mt-0 pointer-events-none'
                  }`}
                >
                  <div className="overflow-hidden">
                    <div className="space-y-2 pb-0.5">
                      {termSuggestions.map((s, sIdx) => (
                        <button
                          key={sIdx}
                          type="button"
                          onMouseDown={(e) => {
                            e.preventDefault();
                            onApplySuggestion(index, s, 'term');
                            setPinnedSuggestionSide(null);
                            setRemoteSuggestions({ side: null, query: '', sourceText: '', items: [] });
                            setFocusedField(null);
                          }}
                          className="w-full text-left px-4 py-[9px] rounded-[10px] bg-white dark:bg-[#171836] border border-[#E2E6F0] dark:border-[#2E3856] hover:bg-[#EDEFF4] dark:hover:bg-[#2A2D54] text-[14px] font-normal text-[#282E3E] dark:text-[#CBD5E1] transition-colors"
                        >
                          {renderHighlightedSuggestion(s.term, card.term)}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Drag & Drop Image Overlay for Left Half (from left edge of Image button to right edge of Term textbox, covering suggestions when open) */}
            {(dropUploadingSide === 'term' || (!dropUploadingSide && dropHoverSide === 'term')) && (
              <div className="pointer-events-none absolute top-0 left-0 right-0 -bottom-[1px] z-30 rounded-[4px] bg-white dark:bg-[#202140] border-2 border-dashed border-[#FFCD1F] flex items-center justify-center">
                <div className="relative inline-flex items-center gap-4 px-5 py-2">
                  <span className="text-[14px] font-black text-[#FF725B] leading-none select-none translate-y-1">
                    +
                  </span>
                  <span className="relative text-[17px] font-bold text-[#282E3E] dark:text-white">
                    {dropUploadingSide === 'term' ? 'Đang tải ảnh lên...' : 'Kéo thả để tải lên'}
                    <span
                      aria-hidden="true"
                      className="absolute -top-2 -right-2.5 w-[6px] h-[6px] rounded-full border-[1.5px] border-[#939BB4]"
                    />
                  </span>
                  <span className="text-[14px] font-black text-[#939BB4] leading-none select-none translate-y-1">
                    +
                  </span>
                </div>
              </div>
            )}
          </div>

          {/* Right Half: Definition Input + Label + Suggestions + Add Multiple Choice + Image (Definition) */}
          <div className="relative flex-1 min-w-0 flex flex-col md:flex-row items-stretch md:items-start gap-[21px]">
            {/* Definition Input + Label + Autocomplete + Add Multiple Choice Options Trigger */}
            <div className="flex-1 min-w-0 relative">
              <div onMouseDown={() => setSymbolPickerDismissed(false)}>
                <RichCardField
                  fieldRef={defFieldRef}
                  value={card.definition}
                  htmlValue={card.definitionHtml || ''}
                  placeholder={defPlaceholder}
                  onFocus={() => handleFieldFocus('definition')}
                  onBlur={() => handleFieldBlur('definition')}
                  onChangeText={(val) => {
                    onChange(index, 'definition', val);
                    if (!val.trim()) {
                      setClearedSuggestionSide('definition');
                      setPinnedSuggestionSide(null);
                      setRemoteSuggestions({ side: null, query: '', sourceText: '', items: [] });
                    } else if (clearedSuggestionSide === 'definition') {
                      setClearedSuggestionSide(null);
                    }
                  }}
                  onChangeHtml={(html) => onChange(index, 'definitionHtml', html)}
                  className={
                    isDragging
                      ? 'bg-[#F6F7FB] dark:bg-[#171836] border-transparent !text-[#7D869E] dark:!text-[#9AA3B8]'
                      : defInvalid
                        ? 'bg-white dark:bg-[#171836] border-rose-500'
                        : focusedField === 'definition'
                          ? 'bg-white dark:bg-[#171836] border-[#94A1FF]'
                          : 'bg-[#F6F7FB] hover:bg-[#F1F3F9] dark:bg-[#171836] dark:hover:bg-[#1E2044] border-transparent'
                  }
                />
              </div>

              {focusedField === 'definition' &&
                !symbolPickerDismissed &&
                (defLang === 'math' || defLang === 'chem') &&
                !isDragging && (
                <MathSymbolPicker
                  mode={defLang}
                  onSelectSymbol={(sym) => insertSymbolAtCaret('definition', sym)}
                />
              )}

              <div className="mt-2 flex items-center justify-between gap-2 min-h-[18px]">
                <div className="flex items-center gap-2">
                  {missingDefLang ? (
                    <span className="text-[12px] font-bold text-[#C81E32] dark:text-rose-400">
                      Chọn ngôn ngữ định nghĩa.
                    </span>
                  ) : (
                    <span className="text-[11px] font-bold uppercase tracking-wider text-[#939BB4] dark:text-[#7E87A3]">
                      Định nghĩa
                      {focusedField === 'definition' && card.definition.length > 0 && ` (${card.definition.length}/930)`}
                    </span>
                  )}
                </div>

                {(isCardActive || missingDefLang) && !isDragging && (
                  <div className="relative">
                    <button
                      type="button"
                      onMouseDown={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        setLangMenu((prev) => (prev === 'def' ? null : 'def'));
                      }}
                      className="text-[11px] font-extrabold uppercase tracking-wider text-[#4255FF] hover:text-[#2D3EE0] dark:text-[#8E9BFF] dark:hover:text-[#A8B4FF] transition-colors"
                    >
                      {defLangLabel}
                    </button>
                    {langMenu === 'def' && (
                      <LanguagePickerPopover
                        align="right"
                        selectedCode={defLang}
                        activeLanguages={[termLang, defLang].filter(Boolean)}
                        onSelect={(code) => onChangeDefLang?.(code)}
                        onClose={() => setLangMenu(null)}
                      />
                    )}
                  </div>
                )}
              </div>

              {/* Inline Quizlet-style Suggestion Cards for Definition (instantly replaced when audio, image picker, or MC drawer opens) */}
              {!audioPanelSide && !imagePickerSide && !mcOpen && (
                <div
                  className={`grid transition-[grid-template-rows,opacity,margin] duration-200 ease-out ${
                    defSuggestions.length > 0
                      ? 'grid-rows-[1fr] opacity-100 mt-[25px]'
                      : 'grid-rows-[0fr] opacity-0 mt-0 pointer-events-none'
                  }`}
                >
                  <div className="overflow-hidden">
                    <div className="space-y-2 pb-0.5">
                      {defSuggestions.map((s, sIdx) => (
                        <button
                          key={sIdx}
                          type="button"
                          onMouseDown={(e) => {
                            e.preventDefault();
                            onApplySuggestion(index, s, 'definition');
                            setPinnedSuggestionSide(null);
                            setRemoteSuggestions({ side: null, query: '', sourceText: '', items: [] });
                            setFocusedField(null);
                          }}
                          className="w-full text-left px-4 py-[9px] rounded-[10px] bg-white dark:bg-[#171836] border border-[#E2E6F0] dark:border-[#2E3856] hover:bg-[#EDEFF4] dark:hover:bg-[#2A2D54] text-[14px] font-normal text-[#282E3E] dark:text-[#CBD5E1] transition-colors"
                        >
                          {renderHighlightedSuggestion(s.definition, card.definition)}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {/* Quizlet-style "Thêm lựa chọn trắc nghiệm" row (instantly replaced when audio, image picker, or MC drawer opens) */}
              {!audioPanelSide && !imagePickerSide && !mcOpen && (
                <div
                  className={`grid transition-[grid-template-rows,opacity,margin] duration-200 ease-out ${
                    isCardActive && !isDragging
                      ? 'grid-rows-[1fr] opacity-100 mt-[16px]'
                      : 'grid-rows-[0fr] opacity-0 mt-0 pointer-events-none'
                  }`}
                >
                  <div className="overflow-hidden pt-0.5">
                    <button
                      type="button"
                      onMouseDown={(e) => {
                        e.preventDefault();
                        setMcOpen(true);
                      }}
                      className="inline-flex items-center gap-2 text-[14.5px] font-bold text-[#586380] hover:text-[#282E3E] dark:text-[#A8B1D1] dark:hover:text-white transition-colors"
                    >
                      <ListPlus className="w-[18px] h-[18px]" strokeWidth={2.1} />
                      <span>
                        {hasAllMcOptions
                          ? 'Chỉnh sửa lựa chọn trắc nghiệm'
                          : 'Thêm lựa chọn trắc nghiệm'}
                      </span>
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Right Image Slot (Definition side) */}
            {renderImageSlot('definition')}

            {/* Drag & Drop Image Overlay for Right Half (from left edge of Def textbox to right edge of Image button, covering suggestions & MC button when open) */}
            {(dropUploadingSide === 'definition' || (!dropUploadingSide && dropHoverSide === 'definition')) && (
              <div className="pointer-events-none absolute top-0 left-0 right-0 -bottom-[1px] z-30 rounded-[4px] bg-white dark:bg-[#202140] border-2 border-dashed border-[#FFCD1F] flex items-center justify-center">
                <div className="relative inline-flex items-center gap-4 px-5 py-2">
                  <span className="text-[14px] font-black text-[#FF725B] leading-none select-none translate-y-1">
                    +
                  </span>
                  <span className="relative text-[17px] font-bold text-[#282E3E] dark:text-white">
                    {dropUploadingSide === 'definition' ? 'Đang tải ảnh lên...' : 'Kéo thả để tải lên'}
                    <span
                      aria-hidden="true"
                      className="absolute -top-2 -right-2.5 w-[6px] h-[6px] rounded-full border-[1.5px] border-[#939BB4]"
                    />
                  </span>
                  <span className="text-[14px] font-black text-[#939BB4] leading-none select-none translate-y-1">
                    +
                  </span>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Expanded Multiple Choice Options Drawer (instant show/hide + shared border-t-2 divider like Audio UI) */}
        {mcOpen && (
          <div
            data-no-drag="true"
            onClick={(e) => e.stopPropagation()}
            className="px-6 pt-[44px] pb-[50px] border-t-2 border-[#EDEFF4] dark:border-[#2E3856] bg-white dark:bg-[#202140] rounded-b-2xl grid grid-cols-1 md:grid-cols-2 gap-10"
          >
            <div className="pr-4">
              <p className="text-[14px] font-extrabold uppercase tracking-wide text-[#282E3E] dark:text-white">
                Lựa chọn trắc nghiệm
              </p>
              <p className="mt-4 text-[15.5px] leading-[1.6] font-normal text-[#282E3E] dark:text-[#E2E8F0]">
                Bạn có thể thêm tối đa 3 đáp án trắc nghiệm tùy chỉnh cho câu hỏi của thẻ này.
              </p>
              <p className="mt-4 text-[15.5px] leading-[1.6] font-normal text-[#282E3E] dark:text-[#E2E8F0]">
                Các lựa chọn này sẽ xuất hiện ngẫu nhiên dưới dạng đáp án nhiễu trong chế độ Học và Kiểm tra để giúp bạn ôn tập sâu hơn thay vì học vẹt.
              </p>
            </div>

            <div className="space-y-[32px]">
              {mcOptions.map((optVal, optIdx) => (
                <div key={optIdx}>
                  <input
                    type="text"
                    value={optVal}
                    onChange={(e) => handleMcOptionChange(optIdx, e.target.value)}
                    placeholder={`Nhập lựa chọn trắc nghiệm ${optIdx + 1}`}
                    className="w-full h-[50px] px-4 rounded-[8px] bg-[#F6F7FB] hover:bg-[#F1F3F9] focus:bg-white dark:bg-[#171836] border-2 border-transparent focus:border-[#94A1FF] text-[15px] font-semibold text-[#1A1D28] dark:text-white placeholder:font-semibold placeholder:text-[#939BB4] dark:placeholder:text-[#7E87A3] outline-none transition-all"
                  />
                  <p className="mt-2 text-[11px] font-bold uppercase tracking-wider text-[#939BB4] dark:text-[#7E87A3]">
                    Lựa chọn trắc nghiệm
                  </p>
                </div>
              ))}

              <div className="pt-3 flex items-center justify-between">
                <button
                  type="button"
                  onClick={handleRemoveMcOptions}
                  className="inline-flex items-center gap-2 text-[14.5px] font-bold text-[#4255FF] hover:text-[#2D3EE0] dark:text-[#8E9BFF] transition-colors"
                >
                  <Trash2 className="w-[18px] h-[18px]" strokeWidth={2.1} />
                  <span>Xóa các lựa chọn</span>
                </button>
                <button
                  type="button"
                  onClick={() => setMcOpen(false)}
                  className="inline-flex items-center gap-1.5 text-[14px] font-bold text-[#586380] hover:text-[#282E3E] dark:text-[#A8B1D1] dark:hover:text-white transition-colors"
                >
                  <ChevronUp className="w-4 h-4" strokeWidth={2.4} />
                  <span>Đóng</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Inline Quizlet-style Voice Recording Drawer (smoothly unfolds downward from divider) */}
        {(() => {
          const effectiveAudioSide = audioPanelSide || lastAudioSideRef.current;
          const renderTtsOrEmptyRow = (colSide, sideHasText) =>
            sideHasText ? (
              <button
                type="button"
                onClick={() => playSystemTtsAudio(colSide)}
                className="text-[14.5px] font-bold text-[#4255FF] hover:underline dark:text-[#8E9BFF]"
              >
                Nghe âm thanh ELearner
              </button>
            ) : (
              <p className="text-[14.5px] font-normal text-[#282E3E] dark:text-[#E2E8F0]">
                {colSide === 'term'
                  ? 'Không có âm thanh ELearner cho thuật ngữ này'
                  : 'Không có âm thanh ELearner cho định nghĩa này'}
              </p>
            );

          const renderAudioSideColumn = (colSide) => {
            const isActiveCol = effectiveAudioSide === colSide;
            const sideAudioUrl = recordedAudioBySide[colSide];
            const sideHasText = Boolean((colSide === 'term' ? card.term : card.definition || '').trim());

            if (!isActiveCol) {
              return (
                <div className="flex flex-col items-center justify-start text-center">
                  <div className="h-[50px] flex items-center justify-center">
                    <button
                      type="button"
                      onClick={() => {
                        stopRecording(false);
                        stopAudioPlayback();
                        setAudioPanelSide(colSide);
                      }}
                      aria-label={colSide === 'term' ? 'Chuyển sang thuật ngữ' : 'Chuyển sang định nghĩa'}
                      className="w-[44px] h-[44px] rounded-full bg-[#F1F3F9] dark:bg-[#2E3856] flex items-center justify-center cursor-pointer"
                    >
                      <span className="w-[34px] h-[34px] rounded-full bg-[#D7DCE8] dark:bg-[#3A466B] flex items-center justify-center text-white">
                        <Mic className="w-[18px] h-[18px]" strokeWidth={2.1} />
                      </span>
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      stopRecording(false);
                      stopAudioPlayback();
                      setAudioPanelSide(colSide);
                    }}
                    className="mt-5 inline-flex items-center gap-1.5 text-[14.5px] font-bold text-[#4255FF] hover:text-[#2D3EE0] dark:text-[#8E9BFF] transition-colors"
                  >
                    <ArrowLeftRight className="w-4 h-4" strokeWidth={2.2} />
                    <span>
                      {colSide === 'term' ? 'Chuyển sang thuật ngữ' : 'Chuyển sang định nghĩa'}
                    </span>
                  </button>
                </div>
              );
            }

            // Active recording column (Denied / Recording / Saving... / Recorded / Ready)
            if (micStatus === 'denied') {
              return (
                <div className="flex flex-col items-center justify-start text-center">
                  <div className="h-[50px] flex items-center justify-center">
                    <MicOff className="w-7 h-7 text-[#1A1D28] dark:text-white" strokeWidth={2.2} />
                  </div>
                  <p className="mt-[15px] text-[14.5px] font-extrabold text-[#1A1D28] dark:text-white">
                    Không thể truy cập micro của bạn!
                  </p>
                  <div className="mt-3">{renderTtsOrEmptyRow(colSide, sideHasText)}</div>
                </div>
              );
            }

            if (micStatus === 'recording') {
              const haloScale = (1 + micVolume * 0.55).toFixed(3);
              return (
                <div className="flex flex-col items-center justify-start text-center">
                  <div className="relative h-[50px] w-[50px] flex items-center justify-center">
                    <span
                      className="absolute inset-0 rounded-full bg-[#DFE3FF] transition-transform duration-75 ease-out will-change-transform"
                      style={{ transform: `scale(${haloScale})` }}
                    />
                    <span className="relative z-10 w-[34px] h-[34px] rounded-full bg-[#6E7BFF] text-white flex items-center justify-center">
                      <Mic className="w-[18px] h-[18px]" strokeWidth={2.2} />
                    </span>
                  </div>
                  <p className="mt-5 text-[14.5px] font-normal text-[#282E3E] dark:text-[#E2E8F0]">
                    Đang ghi âm...{recordingSeconds.toFixed(1)} giây
                  </p>
                  <div className="mt-3">{renderTtsOrEmptyRow(colSide, sideHasText)}</div>
                </div>
              );
            }

            if (micStatus === 'saving') {
              return (
                <div className="flex flex-col items-center justify-start text-center">
                  <div className="w-[50px] h-[50px] rounded-full bg-[#DFE3FF] flex items-center justify-center">
                    <span className="w-[34px] h-[34px] rounded-full bg-[#6E7BFF] text-white flex items-center justify-center">
                      <Mic className="w-[18px] h-[18px]" strokeWidth={2.2} />
                    </span>
                  </div>
                  <p className="mt-5 text-[14.5px] font-semibold text-[#586380] dark:text-[#A8B1D1]">
                    Đang lưu...
                  </p>
                  <div className="mt-3">{renderTtsOrEmptyRow(colSide, sideHasText)}</div>
                </div>
              );
            }

            if (sideAudioUrl) {
              return (
                <div className="flex flex-col items-center justify-start text-center">
                  <div className="h-[50px] flex items-center justify-center gap-3">
                    <button
                      type="button"
                      onClick={() => togglePlayRecordedAudio(colSide)}
                      aria-label={isPlayingAudio ? 'Dừng phát' : 'Phát bản ghi âm'}
                      className="w-[44px] h-[44px] rounded-full bg-[#4255FF] hover:bg-[#3545E0] text-white flex items-center justify-center shadow-sm transition"
                    >
                      {isPlayingAudio ? (
                        <Square className="w-[15px] h-[15px] fill-current rounded-[2px]" />
                      ) : (
                        <Play className="w-[17px] h-[17px] fill-current ml-0.5" />
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteRecordedAudio(colSide)}
                      title="Xóa bản ghi âm"
                      aria-label="Xóa bản ghi âm"
                      className="w-[44px] h-[44px] rounded-full bg-[#F6F7FB] hover:bg-[#EDEFF4] dark:bg-[#2E3856] dark:hover:bg-[#3A466B] text-[#586380] dark:text-[#CBD5E1] flex items-center justify-center transition"
                    >
                      <Trash2 className="w-[20px] h-[20px]" strokeWidth={2.1} />
                    </button>
                  </div>

                  <p className="mt-5 text-[14.5px] font-bold text-[#282E3E] dark:text-[#E2E8F0] flex flex-wrap items-center justify-center gap-1.5">
                    <span>Giữ</span>
                    <kbd className="font-sans h-[21px] px-[5px] rounded-[4px] border-2 border-[#939BB4] bg-white dark:bg-[#171836] inline-flex items-center justify-center text-[12px] font-semibold leading-none text-[#939BB4] dark:text-[#CBD5E1]">
                      Shift
                    </kbd>
                    <span className="text-[12px] font-bold text-[#282E3E] dark:text-[#CBD5E1]">+</span>
                    <kbd className="font-sans h-[21px] px-[5px] rounded-[4px] border-2 border-[#939BB4] bg-white dark:bg-[#171836] inline-flex items-center justify-center text-[12px] font-semibold leading-none text-[#939BB4] dark:text-[#CBD5E1]">
                      spacebar
                    </kbd>
                    <span>để ghi âm lại</span>
                  </p>

                  <div className="mt-3">{renderTtsOrEmptyRow(colSide, sideHasText)}</div>
                </div>
              );
            }

            // Default Ready state (larger 50px outer light-blue halo, snug sans-serif Shift/spacebar keycaps)
            return (
              <div className="flex flex-col items-center justify-start text-center">
                <button
                  type="button"
                  onPointerDown={handleMicHoldStart}
                  title="Nhấn giữ để ghi âm, thả tay để lưu"
                  aria-label="Nhấn giữ để ghi âm"
                  className="w-[50px] h-[50px] rounded-full bg-[#DFE3FF] flex items-center justify-center select-none cursor-pointer"
                >
                  <span className="w-[34px] h-[34px] rounded-full bg-[#6E7BFF] text-white flex items-center justify-center">
                    <Mic className="w-[18px] h-[18px]" strokeWidth={2.2} />
                  </span>
                </button>

                <p className="mt-5 text-[14.5px] font-normal text-[#282E3E] dark:text-[#E2E8F0] flex flex-wrap items-center justify-center gap-1.5">
                  <span>Giữ</span>
                  <kbd className="font-sans h-[21px] px-[5px] rounded-[4px] border-2 border-[#939BB4] bg-white dark:bg-[#171836] inline-flex items-center justify-center text-[12px] font-semibold leading-none text-[#939BB4] dark:text-[#CBD5E1]">
                    Shift
                  </kbd>
                  <span className="text-[12px] font-bold text-[#282E3E] dark:text-[#CBD5E1]">+</span>
                  <kbd className="font-sans h-[21px] px-[5px] rounded-[4px] border-2 border-[#939BB4] bg-white dark:bg-[#171836] inline-flex items-center justify-center text-[12px] font-semibold leading-none text-[#939BB4] dark:text-[#CBD5E1]">
                    spacebar
                  </kbd>
                  <span>hoặc</span>
                  <Mic className="w-[18px] h-[18px] text-[#282E3E] dark:text-white inline" strokeWidth={2} />
                  <span>để ghi âm</span>
                </p>

                <div className="mt-3">{renderTtsOrEmptyRow(colSide, sideHasText)}</div>
              </div>
            );
          };

          if (!audioPanelSide) return null;

          return (
            <div
              data-no-drag="true"
              onClick={(e) => e.stopPropagation()}
              className="px-6 pt-[34px] pb-[23px] border-t-2 border-[#EDEFF4] dark:border-[#2E3856] bg-white dark:bg-[#202140] rounded-b-2xl"
            >
              <div className="grid grid-cols-1 md:grid-cols-2 gap-8 items-start min-h-[125px]">
                {renderAudioSideColumn('term')}
                {renderAudioSideColumn('definition')}
              </div>

              {/* Reserved whitespace slot for full-width playback progress bar (zero card height shift) */}
              <div
                className={`mt-4 w-full h-[7px] overflow-hidden rounded-[1px] transition-opacity duration-150 ${
                  isPlayingAudio
                    ? 'bg-[#EDEFF4] dark:bg-[#2E3856] opacity-100'
                    : 'bg-transparent opacity-0 pointer-events-none'
                }`}
              >
                <div
                  className="h-full bg-[#6D7BFF]"
                  style={{ width: `${isPlayingAudio ? playbackProgress : 0}%` }}
                />
              </div>

              <div className="mt-4 flex items-center justify-end">
                <button
                  type="button"
                  onClick={closeAudioPanel}
                  className="inline-flex items-center gap-1.5 text-[13.5px] font-bold text-[#586380] dark:text-[#A8B1D1] hover:text-[#282E3E] dark:hover:text-white transition-colors"
                >
                  <ChevronUp className="w-4 h-4 stroke-[2.4]" />
                  <span>Đóng</span>
                </button>
              </div>
            </div>
          );
        })()}

        {/* Inline Quizlet-style Image Picker Drawer */}
        {imagePickerSide && (
          <InlineCardImagePicker
            side={imagePickerSide}
            card={card}
            onSelectImage={(url, chosenSide) => {
              setSideImageUrl(chosenSide, url);
            }}
            onClose={() => setImagePickerSide(null)}
          />
        )}
      </div>

      {/* Hover zone strictly in the 22px space between card blocks — reveals centered circular '+' */}
      <div
        onMouseEnter={() => {
          if (hideTimerRef.current) clearTimeout(hideTimerRef.current);
          setGapHovered(true);
          setInsertSuppressed(false);
        }}
        onMouseLeave={() => {
          setGapHovered(false);
        }}
        className="absolute left-0 right-0 top-full h-[22px] z-20 flex items-center justify-center"
      >
        <div
          className={`relative group/insert transition-opacity duration-150 ${
            showInsertButton
              ? 'opacity-100 pointer-events-auto'
              : 'opacity-0 pointer-events-none'
          }`}
        >
          <button
            type="button"
            onClick={handleInsertClick}
            aria-label="Thêm thẻ"
            className="w-[30px] h-[30px] rounded-full bg-[#4255FF] hover:bg-[#3545E0] text-white shadow-md flex items-center justify-center transition-transform hover:scale-105"
          >
            <Plus className="w-[15px] h-[15px] stroke-[2.6]" />
          </button>
          <span className="pointer-events-none opacity-0 group-hover/insert:opacity-100 transition-opacity duration-150 absolute left-1/2 -translate-x-1/2 top-full mt-1.5 px-2.5 py-1 rounded-md bg-[#282E3E] text-white text-[12px] font-semibold whitespace-nowrap shadow-lg">
            Thêm thẻ
          </span>
        </div>
      </div>
      {/* Fullscreen Lightbox Preview zooming smoothly out of the small thumbnail */}
      {imagePreview.open &&
        (imagePreview.src || card.imageUrl) &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            data-no-drag="true"
            onClick={closeImagePreview}
            className={`fixed inset-0 z-[95] bg-[#1A1D28]/65 flex items-center justify-center p-6 cursor-zoom-out transition-opacity duration-200 ${
              imagePreview.expanded ? 'opacity-100' : 'opacity-0'
            }`}
          >
            <img
              src={imagePreview.src || card.imageUrl}
              alt={card.term || `Ảnh thẻ ${index + 1}`}
              onClick={closeImagePreview}
              style={{
                transform: imagePreview.expanded
                  ? 'translate3d(0, 0, 0) scale(1)'
                  : imagePreview.fromTransform,
                transition: 'transform 260ms cubic-bezier(0.2, 0.85, 0.25, 1)',
              }}
              className="max-w-[min(920px,82vw)] max-h-[76vh] bg-white object-contain shadow-[0_24px_64px_rgba(15,23,42,0.42)] select-none will-change-transform"
            />
          </div>,
          document.body
        )}
    </div>
  );
}
