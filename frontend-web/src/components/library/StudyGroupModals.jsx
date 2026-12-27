import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  X,
  Users,
  UserPlus,
  Copy,
  Check,
  Plus,
  PlusCircle,
  CheckCircle2,
  Search,
  Trash2,
  LogOut,
  Loader2,
  Layers,
  Share2,
  TrendingUp,
} from 'lucide-react';
import { SidebarFlashcardsIcon } from '../layout/SidebarIcons';
import studyGroupApi from '../../api/studyGroupApi';
import flashcardApi from '../../api/flashcardApi';
import UserAvatar from '../common/UserAvatar';
import {
  QUIZLET_POPUP_BACKDROP_CLASS,
  QUIZLET_POPUP_PANEL_CLASS,
} from '../common/modalStyles';
import { useAuthStore } from '../../store/useAuthStore';
import { extractApiErrorMessage } from '../../utils/userHelpers';

export function CreateGroupModal({ open, onClose, onCreated }) {
  const [name, setName] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (open) {
      setName('');
      setError('');
    }
  }, [open]);

  useEffect(() => {
    if (!open) return undefined;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') onClose?.();
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const canSubmit = name.trim().length > 0 && !submitting;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('Tên nhóm học không được để trống.');
      return;
    }
    setSubmitting(true);
    setError('');
    try {
      const res = await studyGroupApi.createGroup({
        name: name.trim(),
        description: null,
      });
      onCreated?.(res?.data);
      onClose?.();
    } catch (err) {
      setError(extractApiErrorMessage(err, 'Không thể tạo nhóm học.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className={QUIZLET_POPUP_BACKDROP_CLASS}
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="create-study-group-title"
    >
      <div
        className={QUIZLET_POPUP_PANEL_CLASS}
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Đóng"
          className="absolute top-5 right-5 w-9 h-9 rounded-full bg-[#F6F7FB] hover:bg-[#EDEFF4] dark:bg-[#2E3856] dark:hover:bg-[#3A466B] text-[#586380] dark:text-[#A8B1D1] flex items-center justify-center transition-colors"
        >
          <X className="w-4 h-4 stroke-[2.2]" />
        </button>

        <h3
          id="create-study-group-title"
          className="text-[24px] sm:text-[28px] font-extrabold text-[#282E3E] dark:text-white tracking-tight leading-tight pr-10"
        >
          Tạo nhóm học
        </h3>
        <p className="mt-2 text-[14px] sm:text-[15px] text-[#586380] dark:text-[#A8B1D1] leading-relaxed">
          Cùng nhau học thẻ ghi nhớ theo nhóm và theo dõi tiến độ của nhau
        </p>

        <form onSubmit={handleSubmit} className="mt-6">
          {error && (
            <div className="mb-4 rounded-xl bg-red-50 dark:bg-[#431F25] px-3.5 py-2.5 text-xs font-semibold text-red-600 dark:text-red-300">
              {error}
            </div>
          )}

          <input
            type="text"
            autoFocus
            maxLength={150}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="ex. League of learners"
            className="w-full h-[54px] px-4 rounded-[8px] bg-white dark:bg-[#0A082D] border-2 border-[#D9DDE8] dark:border-[#2E3856] hover:border-[#B4BFFF] focus:border-[#8C9EFF] dark:focus:border-[#8C9EFF] text-[15px] font-medium text-[#282E3E] dark:text-white placeholder:text-[#939BB4] placeholder:font-semibold dark:placeholder:text-[#7E89AC] outline-none transition-colors duration-150"
          />

          <div className="mt-6 flex items-center justify-end">
            <button
              type="submit"
              disabled={!canSubmit}
              className={`inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-full text-[14px] font-bold transition ${
                canSubmit
                  ? 'bg-[#4255FF] hover:bg-[#3545E0] text-white shadow-xs cursor-pointer'
                  : 'bg-[#F6F7FB] text-[#B8C0D4] dark:bg-[#2E3856]/60 dark:text-[#64708D] cursor-not-allowed'
              }`}
            >
              {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
              Tạo nhóm
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export function LearnMoreStudyGroupsModal({ open, onClose, onCreateClick, onJoinClick }) {
  useEffect(() => {
    if (!open) return undefined;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') onClose?.();
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const features = [
    {
      icon: Users,
      title: 'Tập hợp bạn học cùng mục tiêu',
      desc: 'Tạo nhóm học riêng và mời bạn bè tham gia nhanh chóng bằng mã mời duy nhất.',
    },
    {
      icon: Share2,
      title: 'Chia sẻ học phần tức thì',
      desc: 'Gom toàn bộ bộ thẻ ghi nhớ của môn học vào một nơi chung để cả nhóm cùng ôn luyện.',
    },
    {
      icon: TrendingUp,
      title: 'Học đều đặn và giữ động lực',
      desc: 'Cùng ôn tập thẻ ghi nhớ, kiểm tra kiến thức và đồng hành tiến bộ mỗi ngày.',
    },
  ];

  return (
    <div
      className={QUIZLET_POPUP_BACKDROP_CLASS}
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="learn-more-study-groups-title"
    >
      <div
        className="w-full max-w-[540px] bg-white dark:bg-[#202140] rounded-2xl shadow-[0_20px_60px_rgba(15,23,42,0.22)] p-7 sm:p-8 relative quizlet-popup-drop-in"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Đóng"
          className="absolute top-5 right-5 w-9 h-9 rounded-full bg-[#F6F7FB] hover:bg-[#EDEFF4] dark:bg-[#2E3856] dark:hover:bg-[#3A466B] text-[#586380] dark:text-[#A8B1D1] flex items-center justify-center transition-colors"
        >
          <X className="w-4 h-4 stroke-[2.2]" />
        </button>

        <h3
          id="learn-more-study-groups-title"
          className="text-[22px] sm:text-[24px] font-extrabold text-[#282E3E] dark:text-white tracking-tight pr-10"
        >
          Về nhóm học trên SmartFlash
        </h3>
        <p className="mt-1.5 text-sm text-[#586380] dark:text-[#A8B1D1]">
          Học cùng bạn bè giúp ghi nhớ lâu hơn và duy trì thói quen ôn tập hiệu quả.
        </p>

        <div className="mt-6 space-y-4">
          {features.map(({ icon: Icon, title, desc }) => (
            <div key={title} className="flex items-start gap-3.5">
              <div className="w-10 h-10 rounded-xl bg-[#EDEFFF] dark:bg-[#2E3856] text-[#4255FF] dark:text-[#9AA7FF] flex items-center justify-center shrink-0">
                <Icon className="w-5 h-5" />
              </div>
              <div>
                <h4 className="text-[14.5px] font-bold text-[#282E3E] dark:text-white">{title}</h4>
                <p className="mt-0.5 text-[13.5px] text-[#586380] dark:text-[#A8B1D1] leading-relaxed">
                  {desc}
                </p>
              </div>
            </div>
          ))}
        </div>

        <div className="mt-7 flex flex-wrap items-center justify-end gap-2.5">
          {onJoinClick && (
            <button
              type="button"
              onClick={() => {
                onClose?.();
                onJoinClick();
              }}
              className="px-5 py-2.5 rounded-full bg-[#F6F7FB] hover:bg-[#EDEFF4] dark:bg-[#2E3856] dark:hover:bg-[#3A466B] text-[#282E3E] dark:text-white text-sm font-bold transition"
            >
              Tham gia bằng mã mời
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              onClose?.();
              onCreateClick?.();
            }}
            className="px-6 py-2.5 rounded-full bg-[#4255FF] hover:bg-[#3545E0] text-white text-sm font-bold transition"
          >
            Tạo nhóm ngay
          </button>
        </div>
      </div>
    </div>
  );
}

export function JoinGroupModal({ open, onClose, onJoined }) {
  const [inviteCode, setInviteCode] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (open) {
      setInviteCode('');
      setError('');
    }
  }, [open]);

  if (!open) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    const cleaned = inviteCode.trim().toUpperCase();
    if (!cleaned) {
      setError('Vui lòng nhập mã mời nhóm học.');
      return;
    }
    setSubmitting(true);
    setError('');
    try {
      const res = await studyGroupApi.joinGroup(cleaned);
      onJoined?.(res?.data);
      onClose?.();
    } catch (err) {
      setError(extractApiErrorMessage(err, 'Mã mời không hợp lệ hoặc bạn đã ở trong nhóm.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className={QUIZLET_POPUP_BACKDROP_CLASS} onClick={onClose}>
      <div
        className="w-full max-w-md bg-white dark:bg-[#202140] rounded-2xl border border-[#EDEFF4] dark:border-[#2E3856] shadow-2xl overflow-hidden quizlet-popup-drop-in"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 border-b border-[#EDEFF4] dark:border-[#2E3856] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <UserPlus className="w-5 h-5 text-[#4255FF]" />
            <h3 className="text-lg font-extrabold text-[#282E3E] dark:text-white">
              Tham gia nhóm học
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-full text-[#586380] hover:bg-[#F6F7FB] dark:text-[#A8B1D1] dark:hover:bg-[#2E3856]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <div className="rounded-xl bg-red-50 dark:bg-[#431F25] px-3.5 py-2.5 text-xs font-semibold text-red-600 dark:text-red-300">
              {error}
            </div>
          )}

          <div>
            <label className="block text-xs font-bold uppercase tracking-wide text-[#586380] dark:text-[#A8B1D1] mb-1.5">
              Mã mời (Invite Code)
            </label>
            <input
              type="text"
              maxLength={15}
              value={inviteCode}
              onChange={(e) => setInviteCode(e.target.value.toUpperCase())}
              placeholder="Ví dụ: GRP7X9A2"
              className="w-full h-11 px-4 rounded-xl bg-[#F6F7FB] dark:bg-[#0A082D] border border-[#D9DDE8] dark:border-[#2E3856] text-base font-extrabold tracking-widest uppercase text-[#282E3E] dark:text-white outline-none focus:border-[#4255FF]"
            />
          </div>

          <div className="pt-2 flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-sm font-bold text-[#586380] hover:bg-[#F6F7FB] dark:text-[#A8B1D1] dark:hover:bg-[#2E3856]"
            >
              Hủy
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-2 px-5 py-2 rounded-xl bg-[#4255FF] hover:bg-[#3545E0] text-white text-sm font-bold disabled:opacity-60 transition"
            >
              {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
              Tham gia nhóm
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export function GroupDetailModal({ groupId, mySets = [], onClose, onChanged }) {
  const { user } = useAuthStore();
  const [detail, setDetail] = useState(null);
  const [loading, setLoading] = useState(true);
  const [selectedSetId, setSelectedSetId] = useState('');
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState('');

  const loadDetail = useCallback(async () => {
    if (!groupId) return;
    setLoading(true);
    setError('');
    try {
      const res = await studyGroupApi.getGroupDetail(groupId);
      setDetail(res?.data || null);
    } catch (err) {
      setError(extractApiErrorMessage(err, 'Không thể tải chi tiết nhóm học.'));
    } finally {
      setLoading(false);
    }
  }, [groupId]);

  useEffect(() => {
    loadDetail();
  }, [loadDetail]);

  if (!groupId) return null;

  const isOwner = detail?.myRole === 'OWNER' || user?.role === 'ADMIN';
  const sharedIds = new Set((detail?.sharedSets || []).map((item) => item.set?.id));
  const availableSetsToShare = mySets.filter((s) => !sharedIds.has(s.id));

  const handleCopyInvite = async () => {
    if (!detail?.inviteCode) return;
    try {
      await navigator.clipboard.writeText(detail.inviteCode);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard failure
    }
  };

  const handleShareSet = async (e) => {
    e.preventDefault();
    if (!selectedSetId) return;
    setBusy(true);
    setError('');
    try {
      const res = await studyGroupApi.shareSetToGroup(groupId, Number(selectedSetId));
      setDetail(res?.data || null);
      setSelectedSetId('');
      onChanged?.();
    } catch (err) {
      setError(extractApiErrorMessage(err, 'Không thể chia sẻ bộ thẻ vào nhóm.'));
    } finally {
      setBusy(false);
    }
  };

  const handleRemoveSharedSet = async (setId) => {
    setBusy(true);
    setError('');
    try {
      const res = await studyGroupApi.removeSetFromGroup(groupId, setId);
      setDetail(res?.data || null);
      onChanged?.();
    } catch (err) {
      setError(extractApiErrorMessage(err, 'Không thể gỡ bộ thẻ khỏi nhóm.'));
    } finally {
      setBusy(false);
    }
  };

  const handleMemberAction = async (targetUserId) => {
    setBusy(true);
    setError('');
    try {
      await studyGroupApi.removeOrLeaveMember(groupId, targetUserId);
      if (targetUserId === user?.id) {
        onChanged?.();
        onClose?.();
        return;
      }
      await loadDetail();
      onChanged?.();
    } catch (err) {
      setError(extractApiErrorMessage(err, 'Không thể cập nhật thành viên nhóm.'));
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteGroup = async () => {
    setBusy(true);
    setError('');
    try {
      await studyGroupApi.deleteGroup(groupId);
      onChanged?.();
      onClose?.();
    } catch (err) {
      setError(extractApiErrorMessage(err, 'Không thể xóa nhóm học.'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[70] bg-[#282E3E]/60 flex items-center justify-center p-4 quizlet-popup-backdrop">
      <div className="w-full max-w-3xl max-h-[90vh] flex flex-col bg-white dark:bg-[#202140] rounded-2xl border border-[#EDEFF4] dark:border-[#2E3856] shadow-2xl overflow-hidden">
        <div className="px-6 py-4 border-b border-[#EDEFF4] dark:border-[#2E3856] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <Users className="w-5 h-5 text-[#4255FF] shrink-0" />
            <h3 className="text-lg font-extrabold text-[#282E3E] dark:text-white truncate">
              {detail?.name || 'Chi tiết nhóm học'}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-full text-[#586380] hover:bg-[#F6F7FB] dark:text-[#A8B1D1] dark:hover:bg-[#2E3856]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 overflow-y-auto space-y-6">
          {error && (
            <div className="rounded-xl bg-red-50 dark:bg-[#431F25] px-3.5 py-2.5 text-xs font-semibold text-red-600 dark:text-red-300">
              {error}
            </div>
          )}

          {loading ? (
            <div className="py-12 flex items-center justify-center gap-2 text-sm text-[#586380] dark:text-[#A8B1D1]">
              <Loader2 className="w-5 h-5 animate-spin text-[#4255FF]" />
              Đang tải thông tin nhóm...
            </div>
          ) : detail ? (
            <>
              {/* Header Info & Invite Code */}
              <div className="flex flex-wrap items-center justify-between gap-3 bg-[#F6F7FB] dark:bg-[#171836] rounded-xl p-4">
                <div className="min-w-0">
                  <p className="text-sm text-[#586380] dark:text-[#A8B1D1]">
                    {detail.description || 'Không có mô tả.'}
                  </p>
                  <p className="mt-1 text-xs font-bold text-[#282E3E] dark:text-white">
                    Vai trò của bạn: {detail.myRole} • {detail.members?.length || 0} thành viên
                  </p>
                </div>

                <button
                  type="button"
                  onClick={handleCopyInvite}
                  className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white dark:bg-[#202140] border border-[#D9DDE8] dark:border-[#2E3856] text-xs font-extrabold tracking-wider text-[#4255FF] dark:text-[#9AA7FF] hover:border-[#4255FF]"
                >
                  {copied ? <Check className="w-4 h-4 text-emerald-500" /> : <Copy className="w-4 h-4" />}
                  {copied ? 'ĐÃ COPY MÃ' : `MÃ MỜI: ${detail.inviteCode}`}
                </button>
              </div>

              {/* Share Set to Group */}
              <form onSubmit={handleShareSet} className="flex flex-col sm:flex-row gap-2">
                <select
                  value={selectedSetId}
                  onChange={(e) => setSelectedSetId(e.target.value)}
                  className="flex-1 h-10 px-3 rounded-xl bg-[#F6F7FB] dark:bg-[#0A082D] border border-[#D9DDE8] dark:border-[#2E3856] text-sm font-medium text-[#282E3E] dark:text-white outline-none focus:border-[#4255FF]"
                >
                  <option value="">-- Chia sẻ bộ thẻ của bạn vào nhóm --</option>
                  {availableSetsToShare.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.title} ({s.cardCount ?? 0} thuật ngữ)
                    </option>
                  ))}
                </select>
                <button
                  type="submit"
                  disabled={!selectedSetId || busy}
                  className="inline-flex items-center justify-center gap-1.5 h-10 px-4 rounded-xl bg-[#4255FF] hover:bg-[#3545E0] text-white text-sm font-bold disabled:opacity-50 transition"
                >
                  <Plus className="w-4 h-4" />
                  Chia sẻ vào nhóm
                </button>
              </form>

              {/* Shared Sets */}
              <div className="space-y-2.5">
                <h4 className="text-xs font-bold uppercase tracking-wide text-[#586380] dark:text-[#A8B1D1]">
                  Bộ thẻ được chia sẻ ({detail.sharedSets?.length || 0})
                </h4>
                {!detail.sharedSets || detail.sharedSets.length === 0 ? (
                  <p className="text-sm text-[#586380] dark:text-[#A8B1D1] py-5 text-center border border-dashed border-[#D9DDE8] dark:border-[#2E3856] rounded-xl">
                    Chưa có bộ thẻ nào được chia sẻ trong nhóm.
                  </p>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {detail.sharedSets.map((item) => (
                      <div
                        key={item.set?.id}
                        className="p-3.5 rounded-xl border border-[#EDEFF4] dark:border-[#2E3856] flex items-center justify-between gap-2"
                      >
                        <Link to={`/sets/${item.set?.id}`} className="min-w-0 flex-1">
                          <p className="text-sm font-bold text-[#282E3E] dark:text-white truncate hover:text-[#4255FF]">
                            {item.set?.title}
                          </p>
                          <p className="text-xs text-[#586380] dark:text-[#A8B1D1] flex items-center gap-1.5 mt-0.5">
                            <Layers className="w-3.5 h-3.5" />
                            {item.set?.cardCount ?? 0} thuật ngữ • bởi @{item.sharedByUsername}
                          </p>
                        </Link>
                        {(isOwner || item.sharedByUserId === user?.id) && (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => handleRemoveSharedSet(item.set?.id)}
                            title="Gỡ bộ thẻ khỏi nhóm"
                            className="p-1.5 rounded-lg text-[#586380] hover:bg-red-50 hover:text-red-600 dark:text-[#A8B1D1] dark:hover:bg-[#431F25]"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Members */}
              <div className="space-y-2.5">
                <h4 className="text-xs font-bold uppercase tracking-wide text-[#586380] dark:text-[#A8B1D1]">
                  Thành viên ({detail.members?.length || 0})
                </h4>
                <div className="divide-y divide-[#EDEFF4] dark:divide-[#2E3856] border border-[#EDEFF4] dark:border-[#2E3856] rounded-xl overflow-hidden">
                  {(detail.members || []).map((m) => (
                    <div key={m.userId} className="px-4 py-2.5 flex items-center justify-between gap-3">
                      <Link to={`/users/${m.username}`} className="flex items-center gap-2.5 min-w-0">
                        <UserAvatar src={m.avatarUrl} fullName={m.fullName} username={m.username} size="xs" />
                        <div className="min-w-0">
                          <p className="text-sm font-bold text-[#282E3E] dark:text-white truncate">
                            {m.fullName || m.username}
                          </p>
                          <p className="text-xs text-[#586380] dark:text-[#A8B1D1]">@{m.username}</p>
                        </div>
                      </Link>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-[#F6F7FB] dark:bg-[#171836] text-[#586380] dark:text-[#A8B1D1]">
                          {m.role}
                        </span>
                        {m.userId === user?.id && m.role !== 'OWNER' && (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => handleMemberAction(m.userId)}
                            title="Rời nhóm"
                            className="p-1.5 rounded-lg text-[#586380] hover:bg-red-50 hover:text-red-600"
                          >
                            <LogOut className="w-4 h-4" />
                          </button>
                        )}
                        {isOwner && m.userId !== user?.id && (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => handleMemberAction(m.userId)}
                            title="Xóa thành viên"
                            className="p-1.5 rounded-lg text-[#586380] hover:bg-red-50 hover:text-red-600"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {isOwner && (
                <div className="pt-2 flex justify-end">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={handleDeleteGroup}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-red-50 hover:bg-red-100 dark:bg-[#431F25] text-red-600 dark:text-red-300 text-xs font-bold transition"
                  >
                    <Trash2 className="w-4 h-4" />
                    Giải tán nhóm học
                  </button>
                </div>
              )}
            </>
          ) : null}
        </div>
      </div>
    </div>
  );
}

export function AddSetToGroupModal({
  open,
  groupId,
  candidateSets = [],
  existingSetIds = [],
  onClose,
  onSaved,
}) {
  const [search, setSearch] = useState('');
  const [selectedIds, setSelectedIds] = useState([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  // Preview state (Image 2)
  const [previewSet, setPreviewSet] = useState(null);
  const [previewCards, setPreviewCards] = useState([]);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [previewError, setPreviewError] = useState('');

  useEffect(() => {
    if (open) {
      setSearch('');
      setSelectedIds([]);
      setError('');
      setPreviewSet(null);
      setPreviewCards([]);
      setPreviewError('');
    }
  }, [open]);

  useEffect(() => {
    if (!open) return undefined;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        if (previewSet) {
          setPreviewSet(null);
        } else {
          onClose?.();
        }
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [open, previewSet, onClose]);

  const handleOpenPreview = async (setItem, e) => {
    e.stopPropagation();
    setPreviewSet(setItem);
    setPreviewCards([]);
    setPreviewError('');
    setPreviewLoading(true);
    try {
      const res = await flashcardApi.getSetById(setItem.id);
      setPreviewCards(res?.data?.cards || []);
    } catch (err) {
      setPreviewError(extractApiErrorMessage(err, 'Không thể tải danh sách thẻ xem trước.'));
    } finally {
      setPreviewLoading(false);
    }
  };

  if (!open) return null;

  const existingSetIdSet = new Set(existingSetIds.map((id) => String(id)));
  const q = search.trim().toLowerCase();
  const filteredSets = candidateSets.filter((s) => {
    if (!s || existingSetIdSet.has(String(s.id))) return false;
    if (!q) return true;
    return (
      s.title?.toLowerCase().includes(q) ||
      s.owner?.username?.toLowerCase().includes(q)
    );
  });

  const toggleSelect = (id) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleChoosePreviewSet = () => {
    if (!previewSet) return;
    setSelectedIds((prev) => (prev.includes(previewSet.id) ? prev : [...prev, previewSet.id]));
    setPreviewSet(null);
  };

  const canSave = selectedIds.length > 0 && !saving;

  const handleSave = async () => {
    if (!canSave) return;
    setSaving(true);
    setError('');
    try {
      let latestDetail = null;
      for (const setId of selectedIds) {
        const res = await studyGroupApi.shareSetToGroup(groupId, Number(setId));
        latestDetail = res?.data || latestDetail;
      }
      onSaved?.(latestDetail, selectedIds.length);
      onClose?.();
    } catch (err) {
      setError(extractApiErrorMessage(err, 'Không thể thêm học phần vào nhóm.'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className={QUIZLET_POPUP_BACKDROP_CLASS}
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="add-set-to-group-title"
    >
      <div
        className="w-full max-w-[774px] bg-white dark:bg-[#202140] rounded-2xl shadow-[0_20px_60px_rgba(15,23,42,0.22)] relative quizlet-popup-drop-in h-[454px] max-h-[calc(100vh-120px)] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {previewSet ? (
          /* PREVIEW VIEW (Image 2) */
          <>
            <div className="relative flex-1 min-h-0 flex flex-col">
              <div className="flex-1 overflow-y-auto quizlet-modal-scroll px-7 sm:px-10 pt-[34px] sm:pt-[42px] pb-12">
                <h3
                  id="add-set-to-group-title"
                  className="text-[26px] sm:text-[30px] font-extrabold text-[#282E3E] dark:text-white tracking-tight leading-[1.22] pr-6"
                >
                  {previewSet.title}
                </h3>

                {previewLoading ? (
                  <div className="py-16 flex items-center justify-center gap-2 text-[14px] font-semibold text-[#586380] dark:text-[#A8B1D1]">
                    <Loader2 className="w-5 h-5 animate-spin text-[#4255FF]" />
                    Đang tải thuật ngữ...
                  </div>
                ) : previewError ? (
                  <div className="mt-6 rounded-xl bg-red-50 dark:bg-[#431F25] px-4 py-3 text-[13.5px] font-semibold text-red-600 dark:text-red-300">
                    {previewError}
                  </div>
                ) : previewCards.length === 0 ? (
                  <p className="mt-8 text-[14.5px] font-semibold text-[#586380] dark:text-[#A8B1D1]">
                    Học phần này chưa có thuật ngữ nào.
                  </p>
                ) : (
                  <div className="mt-7 space-y-6">
                    {previewCards.map((card, idx) => (
                      <div key={card.id || idx}>
                        <p className="text-[15px] font-bold text-[#282E3E] dark:text-white leading-snug">
                          {card.term}
                        </p>
                        <p className="mt-1.5 text-[14.5px] font-normal text-[#282E3E] dark:text-[#F6F7FB] leading-relaxed">
                          {card.definition}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Soft bottom fade-out mist above divider */}
              <div className="pointer-events-none absolute inset-x-0 bottom-0 h-11 bg-gradient-to-t from-white via-white/85 to-transparent dark:from-[#202140] dark:via-[#202140]/85" />
            </div>

            {/* Footer with divider close to bottom edge */}
            <div className="shrink-0 border-t border-[#EDEFF4] dark:border-[#2E3856] px-7 sm:px-10 py-3.5 bg-white dark:bg-[#202140] flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setPreviewSet(null)}
                className="px-5 py-2.5 rounded-full bg-[#F6F7FB] hover:bg-[#EDEFF4] dark:bg-[#2E3856] dark:hover:bg-[#3A466B] text-[14px] font-bold text-[#586380] hover:text-[#282E3E] dark:text-[#A8B1D1] dark:hover:text-white transition-colors"
              >
                Quay lại tìm kiếm
              </button>
              <button
                type="button"
                onClick={handleChoosePreviewSet}
                className="px-6 py-2.5 rounded-full bg-[#4255FF] hover:bg-[#3545E0] text-white text-[14px] font-bold transition shadow-xs"
              >
                Chọn học phần này
              </button>
            </div>
          </>
        ) : (
          /* ADD SET LIST VIEW (Image 1) */
          <>
            <button
              type="button"
              onClick={onClose}
              aria-label="Đóng"
              className="absolute top-5 right-6 z-20 w-9 h-9 rounded-full bg-white/80 hover:bg-[#F6F7FB] dark:bg-[#202140]/80 dark:hover:bg-[#2E3856] text-[#586380] dark:text-[#A8B1D1] flex items-center justify-center transition-colors"
            >
              <X className="w-5 h-5 stroke-[2.1]" />
            </button>

            <div className="relative flex-1 min-h-0 flex flex-col">
              {/* Scrollable body with scrollbar at the right edge of the popup */}
              <div className="flex-1 overflow-y-auto quizlet-modal-scroll px-7 sm:px-10 pt-[34px] sm:pt-[42px] pb-10">
                <h3
                  id="add-set-to-group-title"
                  className="text-[26px] sm:text-[30px] font-extrabold text-[#282E3E] dark:text-white tracking-tight leading-tight pr-10"
                >
                  Thêm học phần
                </h3>

                {/* Recents label (aligned with set icons below) + Search input */}
                <div className="mt-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <span className="text-[14px] font-bold text-[#586380] dark:text-[#A8B1D1]">
                    Gần đây
                  </span>

                  <div className="relative w-full sm:w-[270px]">
                    <input
                      type="text"
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      placeholder="Tìm học phần gần đây"
                      className="w-full h-[46px] pl-4 pr-10 rounded-[10px] bg-[#F6F7FB] dark:bg-[#0A082D] border-2 border-transparent dark:border-[#2E3856] hover:border-[#D9DDE8] focus:bg-white dark:focus:bg-[#0A082D] focus:border-[#8C9EFF] dark:focus:border-[#8C9EFF] text-[14px] font-medium text-[#282E3E] dark:text-white placeholder:text-[#939BB4] placeholder:font-semibold dark:placeholder:text-[#7E89AC] outline-none transition-all duration-150"
                    />
                    <Search className="w-4 h-4 text-[#586380] dark:text-[#A8B1D1] absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  </div>
                </div>

                {error && (
                  <div className="mt-4 rounded-xl bg-red-50 dark:bg-[#431F25] px-3.5 py-2.5 text-xs font-semibold text-red-600 dark:text-red-300">
                    {error}
                  </div>
                )}

                {/* Set List (negative horizontal margin keeps icons aligned with "Gần đây") */}
                <div className="mt-4 space-y-1">
                  {filteredSets.length === 0 ? (
                    <div className="py-10 text-center text-[14px] font-semibold text-[#586380] dark:text-[#A8B1D1]">
                      {q
                        ? `Không tìm thấy học phần nào khớp với "${search}".`
                        : 'Không còn học phần nào để thêm vào nhóm này.'}
                    </div>
                  ) : (
                    filteredSets.map((s) => {
                      const isSelected = selectedIds.includes(s.id);
                      return (
                        <div
                          key={s.id}
                          onClick={() => toggleSelect(s.id)}
                          className={`group -mx-3 px-3 py-[13px] rounded-[12px] cursor-pointer flex items-center justify-between gap-3 transition-colors ${
                            isSelected
                              ? 'bg-[#F6F7FB] dark:bg-[#171836]'
                              : 'hover:bg-[#F6F7FB] dark:hover:bg-[#171836]'
                          }`}
                        >
                          <div className="flex items-center gap-3.5 min-w-0 flex-1">
                            <div className="w-10 h-10 rounded-lg bg-[#E0F2FE] dark:bg-[#1E3A5F] text-[#0284C7] dark:text-[#38BDF8] flex items-center justify-center shrink-0">
                              <SidebarFlashcardsIcon className="w-6 h-6" />
                            </div>
                            <div className="min-w-0">
                              <p className="text-[14px] font-bold tracking-[-0.01em] text-[#282E3E] dark:text-white truncate leading-[1.35]">
                                {s.title}
                              </p>
                              <p className="mt-0.5 text-[12.5px] font-semibold text-[#586380] dark:text-[#A8B1D1] flex items-center truncate">
                                <span className="shrink-0">{s.cardCount ?? 0} thuật ngữ</span>
                                <span
                                  className="mx-2 w-[3.5px] h-[3.5px] rounded-full bg-[#586380] dark:bg-[#A8B1D1] shrink-0"
                                  aria-hidden="true"
                                />
                                <span className="truncate">bởi {s.owner?.username || 'bạn'}</span>
                              </p>
                            </div>
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            <button
                              type="button"
                              onClick={(e) => handleOpenPreview(s, e)}
                              className={`px-4 py-1.5 rounded-full text-[13.5px] font-bold text-[#586380] hover:text-[#282E3E] dark:text-[#A8B1D1] dark:hover:text-white transition-all duration-150 ${
                                isSelected
                                  ? 'opacity-100 bg-[#EDEFF4]/90 hover:bg-[#E2E6F0] dark:bg-[#2E3856] dark:hover:bg-[#3A466B]'
                                  : 'opacity-0 group-hover:opacity-100 focus:opacity-100 hover:bg-[#EDEFF4] dark:hover:bg-[#2E3856]'
                              }`}
                            >
                              Xem trước
                            </button>

                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                toggleSelect(s.id);
                              }}
                              aria-label={isSelected ? 'Bỏ chọn học phần' : 'Chọn học phần'}
                              className="w-8 h-8 rounded-full flex items-center justify-center shrink-0 hover:bg-[#EDEFF4] dark:hover:bg-[#2E3856] transition-colors"
                            >
                              {isSelected ? (
                                <span className="w-[21px] h-[21px] rounded-full bg-[#586380] dark:bg-[#9AA7FF] text-white dark:text-[#0A082D] flex items-center justify-center transition-transform duration-150 scale-100">
                                  <Check className="w-3.5 h-3.5 stroke-[3]" />
                                </span>
                              ) : (
                                <PlusCircle
                                  className="w-[21px] h-[21px] text-[#586380] dark:text-[#A8B1D1]"
                                  strokeWidth={1.85}
                                />
                              )}
                            </button>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>

              {/* Soft bottom fade-out mist above divider */}
              <div className="pointer-events-none absolute inset-x-0 bottom-0 h-11 bg-gradient-to-t from-white via-white/85 to-transparent dark:from-[#202140] dark:via-[#202140]/85" />
            </div>

            {/* Footer with divider close to bottom edge */}
            <div className="shrink-0 border-t border-[#EDEFF4] dark:border-[#2E3856] px-7 sm:px-10 py-3.5 bg-white dark:bg-[#202140] flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={onClose}
                className="px-5 py-2.5 rounded-full bg-[#F6F7FB] hover:bg-[#EDEFF4] dark:bg-[#2E3856] dark:hover:bg-[#3A466B] text-[14px] font-bold text-[#282E3E] dark:text-white transition-colors"
              >
                Hủy
              </button>
              <button
                type="button"
                disabled={!canSave}
                onClick={handleSave}
                className={`inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-full text-[14px] font-bold transition ${
                  canSave
                    ? 'bg-[#4255FF] hover:bg-[#3545E0] text-white shadow-xs cursor-pointer'
                    : 'bg-[#F6F7FB] text-[#B8C0D4] dark:bg-[#2E3856]/60 dark:text-[#64708D] cursor-not-allowed'
                }`}
              >
                {saving && <Loader2 className="w-4 h-4 animate-spin" />}
                Lưu
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

export function RenameGroupModal({ open, currentName = '', onClose, onRenamed }) {
  const [name, setName] = useState(currentName);

  useEffect(() => {
    if (open) setName(currentName || '');
  }, [open, currentName]);

  useEffect(() => {
    if (!open) return undefined;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') onClose?.();
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const trimmed = name.trim();
  const canSubmit = trimmed.length > 0 && trimmed !== currentName.trim();

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!canSubmit) return;
    onRenamed?.(trimmed);
    onClose?.();
  };

  return (
    <div
      className={QUIZLET_POPUP_BACKDROP_CLASS}
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="rename-group-title"
    >
      <div
        className={QUIZLET_POPUP_PANEL_CLASS}
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Đóng"
          className="absolute top-5 right-5 w-9 h-9 rounded-full bg-[#F6F7FB] hover:bg-[#EDEFF4] dark:bg-[#2E3856] dark:hover:bg-[#3A466B] text-[#586380] dark:text-[#A8B1D1] flex items-center justify-center transition-colors"
        >
          <X className="w-4 h-4 stroke-[2.2]" />
        </button>

        <h3
          id="rename-group-title"
          className="text-[24px] sm:text-[28px] font-extrabold text-[#282E3E] dark:text-white tracking-tight leading-tight pr-10"
        >
          Đổi tên nhóm
        </h3>
        <p className="mt-2 text-[14px] sm:text-[15px] text-[#586380] dark:text-[#A8B1D1]">
          Cập nhật tên hiển thị mới cho nhóm học của bạn
        </p>

        <form onSubmit={handleSubmit} className="mt-6">
          <input
            type="text"
            autoFocus
            maxLength={150}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Nhập tên nhóm mới"
            className="w-full h-[54px] px-4 rounded-[8px] bg-white dark:bg-[#0A082D] border-2 border-[#D9DDE8] dark:border-[#2E3856] hover:border-[#B4BFFF] focus:border-[#8C9EFF] dark:focus:border-[#8C9EFF] text-[15px] font-medium text-[#282E3E] dark:text-white placeholder:text-[#939BB4] placeholder:font-semibold dark:placeholder:text-[#7E89AC] outline-none transition-colors duration-150"
          />

          <div className="mt-6 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-5 py-2.5 rounded-full bg-[#F6F7FB] hover:bg-[#EDEFF4] dark:bg-[#2E3856] dark:hover:bg-[#3A466B] text-[14px] font-bold text-[#586380] hover:text-[#282E3E] dark:text-[#A8B1D1] dark:hover:text-white transition-colors"
            >
              Hủy
            </button>
            <button
              type="submit"
              disabled={!canSubmit}
              className={`px-6 py-2.5 rounded-full text-[14px] font-bold transition ${
                canSubmit
                  ? 'bg-[#4255FF] hover:bg-[#3545E0] text-white shadow-xs cursor-pointer'
                  : 'bg-[#F6F7FB] text-[#B8C0D4] dark:bg-[#2E3856]/60 dark:text-[#64708D] cursor-not-allowed'
              }`}
            >
              Lưu
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export function AcceptInviteGroupModal({ open, inviteCode, onDecline, onAccepted }) {
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (open) setError('');
  }, [open, inviteCode]);

  useEffect(() => {
    if (!open) return undefined;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && !submitting) onDecline?.();
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [open, submitting, onDecline]);

  if (!open || !inviteCode) return null;

  const handleAccept = async () => {
    setSubmitting(true);
    setError('');
    try {
      const res = await studyGroupApi.joinGroup(inviteCode.trim().toUpperCase());
      onAccepted?.(res?.data);
    } catch (err) {
      setError(
        extractApiErrorMessage(
          err,
          'Liên kết mời không hợp lệ, đã hết hạn hoặc bạn đã là thành viên của nhóm này.'
        )
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className={QUIZLET_POPUP_BACKDROP_CLASS}
      onClick={() => !submitting && onDecline?.()}
      role="dialog"
      aria-modal="true"
      aria-labelledby="accept-invite-group-title"
    >
      <div
        className={QUIZLET_POPUP_PANEL_CLASS}
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          disabled={submitting}
          onClick={onDecline}
          aria-label="Đóng"
          className="absolute top-5 right-5 w-9 h-9 rounded-full bg-[#F6F7FB] hover:bg-[#EDEFF4] dark:bg-[#2E3856] dark:hover:bg-[#3A466B] text-[#586380] dark:text-[#A8B1D1] flex items-center justify-center transition-colors"
        >
          <X className="w-4 h-4 stroke-[2.2]" />
        </button>

        <h3
          id="accept-invite-group-title"
          className="text-[24px] sm:text-[28px] font-extrabold text-[#282E3E] dark:text-white tracking-tight leading-tight pr-10"
        >
          Bạn đã được mời tham gia một nhóm học
        </h3>

        <p className="mt-[15px] text-[16px] sm:text-[17px] font-medium text-[#282E3E] dark:text-[#E2E8F0] leading-snug">
          Bạn có muốn chấp nhận lời mời này và tham gia nhóm học không?
        </p>

        <p className="mt-[26px] text-[12px] font-medium text-[#586380] dark:text-[#A8B1D1] leading-relaxed">
          Bằng cách chấp nhận lời mời, thông tin của bạn sẽ hiển thị với những người đã tham gia nhóm học, và bạn đồng ý với{' '}
          <span className="text-[#4255FF] dark:text-[#9AA7FF] font-semibold">
            Điều khoản dịch vụ
          </span>{' '}
          và{' '}
          <span className="text-[#4255FF] dark:text-[#9AA7FF] font-semibold">
            Chính sách quyền riêng tư
          </span>{' '}
          của ELearner.
        </p>

        {error && (
          <div className="mt-4 rounded-xl bg-red-50 dark:bg-[#431F25] px-3.5 py-2.5 text-xs font-semibold text-red-600 dark:text-red-300">
            {error}
          </div>
        )}

        <div className="mt-[42px] -mb-3 -mr-2 flex items-center justify-end gap-3">
          <button
            type="button"
            disabled={submitting}
            onClick={onDecline}
            className="px-5 py-2.5 rounded-full bg-[#F6F7FB] hover:bg-[#EDEFF4] dark:bg-[#2E3856] dark:hover:bg-[#3A466B] text-[14px] font-bold text-[#586380] hover:text-[#282E3E] dark:text-[#A8B1D1] dark:hover:text-white transition-colors"
          >
            Từ chối
          </button>
          <button
            type="button"
            disabled={submitting}
            onClick={handleAccept}
            className="inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-full bg-[#4255FF] hover:bg-[#3545E0] text-white text-[14px] font-bold transition shadow-xs disabled:opacity-60"
          >
            {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
            Chấp nhận lời mời
          </button>
        </div>
      </div>
    </div>
  );
}
