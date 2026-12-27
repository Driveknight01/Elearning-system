import React, { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { Loader2, X } from 'lucide-react';
import MainLayout from '../components/layout/MainLayout';
import PageFooterBar from '../components/common/PageFooterBar';
import { SidebarStudyGroupsIcon } from '../components/layout/SidebarIcons';
import {
  CreateGroupModal,
  JoinGroupModal,
  LearnMoreStudyGroupsModal,
  AcceptInviteGroupModal,
} from '../components/library/StudyGroupModals';
import studyGroupApi from '../api/studyGroupApi';
import { extractApiErrorMessage } from '../utils/userHelpers';
import emptyStudyGroupImg from '../assets/study-groups/empty-study-group.png';

function StudyGroupsHeaderIcon({ className = 'w-9 h-9' }) {
  return (
    <svg viewBox="0 0 36 36" fill="none" className={className} aria-hidden="true">
      {/* Left person (cyan-blue) */}
      <circle cx="8.5" cy="14" r="3.2" fill="#38BDF8" />
      <path
        d="M3.5 24.5C3.5 21.6 5.7 19.5 8.5 19.5C10.1 19.5 11.5 20.2 12.4 21.3L11.2 26.5H5.2C4.2 26.5 3.5 25.6 3.5 24.5Z"
        fill="#38BDF8"
      />
      {/* Right person (periwinkle) */}
      <circle cx="27.5" cy="14" r="3.2" fill="#60A5FA" />
      <path
        d="M32.5 24.5C32.5 21.6 30.3 19.5 27.5 19.5C25.9 19.5 24.5 20.2 23.6 21.3L24.8 26.5H30.8C31.8 26.5 32.5 25.6 32.5 24.5Z"
        fill="#60A5FA"
      />
      {/* Center person (primary indigo) */}
      <circle cx="18" cy="12" r="4.3" fill="#4255FF" />
      <path
        d="M10.8 26.2C10.8 22.1 14 19 18 19C22 19 25.2 22.1 25.2 26.2C25.2 27.5 24.2 28.5 22.9 28.5H13.1C11.8 28.5 10.8 27.5 10.8 26.2Z"
        fill="#4255FF"
      />
    </svg>
  );
}

export default function StudyGroupsPage() {
  const { inviteCode: inviteCodeParam } = useParams();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const inviteCode = inviteCodeParam || searchParams.get('invite') || '';

  const [groups, setGroups] = useState([]);
  const [loading, setLoading] = useState(true);
  const [toastMsg, setToastMsg] = useState('');

  const [createGroupOpen, setCreateGroupOpen] = useState(false);
  const [joinGroupOpen, setJoinGroupOpen] = useState(false);
  const [learnMoreOpen, setLearnMoreOpen] = useState(false);
  const [inviteModalOpen, setInviteModalOpen] = useState(Boolean(inviteCode));

  useEffect(() => {
    setInviteModalOpen(Boolean(inviteCode));
  }, [inviteCode]);

  const showToast = (text) => {
    setToastMsg(text);
  };

  useEffect(() => {
    if (!toastMsg) return undefined;
    const t = setTimeout(() => setToastMsg(''), 3000);
    return () => clearTimeout(t);
  }, [toastMsg]);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const groupRes = await studyGroupApi.getMyGroups().catch(() => null);
      setGroups(groupRes?.data || []);
    } catch (err) {
      showToast(extractApiErrorMessage(err, 'Không thể tải danh sách nhóm học.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useEffect(() => {
    if (searchParams.get('create') === '1') {
      setCreateGroupOpen(true);
      const next = new URLSearchParams(searchParams);
      next.delete('create');
      setSearchParams(next, { replace: true });
    }
  }, [searchParams, setSearchParams]);

  return (
    <MainLayout>
      <div className="max-w-[1160px] mx-auto px-[28px] sm:px-[44px] pt-[30px] pb-4 flex flex-col min-h-[calc(100vh-4rem)]">
        {loading ? (
          <div className="flex-1 min-h-[485px] rounded-[20px] bg-[#F6F7FB] dark:bg-[#202140] flex items-center justify-center gap-2 text-sm font-semibold text-[#586380] dark:text-[#A8B1D1]">
            <Loader2 className="w-5 h-5 animate-spin text-[#4255FF]" />
            Đang tải nhóm học...
          </div>
        ) : groups.length === 0 ? (
          /* Empty State */
          <div className="flex-1 min-h-[485px] rounded-[20px] bg-[#F6F7FB] dark:bg-[#202140] px-6 py-12 sm:py-14 flex flex-col items-center justify-center text-center">
            <img
              src={emptyStudyGroupImg}
              alt="Nhóm học ELearner"
              className="w-[240px] sm:w-[276px] h-auto object-contain mb-7 select-none"
            />

            <h1 className="text-[20px] sm:text-[24px] font-extrabold text-[#282E3E] dark:text-white tracking-tight leading-[1.32] max-w-[440px]">
              Tạo nhóm học trên ELearner
              <br />
              và cùng nhau học thẻ ghi nhớ
            </h1>

            <button
              type="button"
              onClick={() => setCreateGroupOpen(true)}
              className="mt-[36px] px-[31px] py-[9.5px] rounded-full bg-[#4255FF] hover:bg-[#3545E0] active:scale-[0.99] text-white text-[15px] font-bold transition shadow-xs"
            >
              Tạo nhóm
            </button>

            <button
              type="button"
              onClick={() => setLearnMoreOpen(true)}
              className="mt-4 text-[14.5px] font-bold text-[#4255FF] dark:text-[#9AA7FF] hover:underline"
            >
              Tìm hiểu thêm về nhóm học
            </button>
          </div>
        ) : (
          /* Active Study Groups List — matching Quizlet Study Groups list view */
          <div className="flex-1">
            <div className="flex flex-wrap items-center justify-between gap-4 pt-1">
              <div className="flex items-center gap-3.5 ml-[12px]">
                <StudyGroupsHeaderIcon className="w-11 h-11 shrink-0" />
                <h1 className="text-[26px] sm:text-[30px] font-extrabold text-[#282E3E] dark:text-white tracking-tight leading-tight">
                  Nhóm học
                </h1>
              </div>

              <button
                type="button"
                onClick={() => setCreateGroupOpen(true)}
                className="px-5 py-2.5 rounded-full bg-[#F6F7FB] hover:bg-[#EDEFF4] dark:bg-[#202140] dark:hover:bg-[#2E3856] text-[14px] font-bold text-[#586380] hover:text-[#282E3E] dark:text-[#A8B1D1] dark:hover:text-white transition-colors"
              >
                Tạo nhóm mới
              </button>
            </div>

            <div className="mt-7 space-y-1.5">
              {groups.map((g) => (
                <Link
                  key={g.id}
                  to={`/study-groups/${g.id}`}
                  className="group flex items-center gap-4 px-4 py-3.5 rounded-[10px] hover:bg-[#F6F7FB] dark:hover:bg-[#202140] transition-colors"
                >
                  <div className="w-10 h-10 rounded-lg bg-[#EDEFF4] dark:bg-[#202140] group-hover:bg-[#E2E6F0] dark:group-hover:bg-[#2E3856] text-[#586380] dark:text-[#A8B1D1] flex items-center justify-center shrink-0 transition-colors">
                    <SidebarStudyGroupsIcon className="w-5 h-5" />
                  </div>

                  <div className="min-w-0 flex-1">
                    <p className="text-[15px] font-bold text-[#282E3E] dark:text-white truncate leading-snug">
                      {g.name}
                    </p>
                    <p className="mt-0.5 text-[13px] font-semibold text-[#586380] dark:text-[#A8B1D1]">
                      {g.setCount ?? 0} học phần · {g.memberCount ?? 1} thành viên
                    </p>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        )}

        {/* Reusable Horizontal White Footer Bar: Privacy, Terms, Language */}
        <PageFooterBar
          onPrivacyClick={() =>
            showToast('Chính sách quyền riêng tư của ELearner đang được áp dụng.')
          }
          onTermsClick={() =>
            showToast('Điều khoản sử dụng của ELearner đang được áp dụng.')
          }
        />
      </div>

      {/* Modals */}
      <CreateGroupModal
        open={createGroupOpen}
        onClose={() => setCreateGroupOpen(false)}
        onCreated={async (created) => {
          showToast(`Đã tạo nhóm "${created?.name}".`);
          await loadData();
        }}
      />

      <JoinGroupModal
        open={joinGroupOpen}
        onClose={() => setJoinGroupOpen(false)}
        onJoined={async (joined) => {
          showToast(`Bạn đã tham gia nhóm "${joined?.name}".`);
          await loadData();
        }}
      />

      <LearnMoreStudyGroupsModal
        open={learnMoreOpen}
        onClose={() => setLearnMoreOpen(false)}
        onCreateClick={() => setCreateGroupOpen(true)}
        onJoinClick={() => setJoinGroupOpen(true)}
      />

      <AcceptInviteGroupModal
        open={inviteModalOpen}
        inviteCode={inviteCode}
        onDecline={() => {
          setInviteModalOpen(false);
          navigate('/study-groups', { replace: true });
        }}
        onAccepted={(joined) => {
          setInviteModalOpen(false);
          if (joined?.id) {
            navigate(`/study-groups/${joined.id}`, {
              replace: true,
              state: { toast: `Bạn đã tham gia nhóm "${joined?.name}".` },
            });
          } else {
            navigate('/study-groups', { replace: true });
            showToast('Bạn đã tham gia nhóm học thành công.');
            loadData();
          }
        }}
      />

      {/* Dark Bottom-Right Toast */}
      {toastMsg && (
        <div className="fixed bottom-6 right-6 z-50 px-4 py-3 rounded-xl bg-[#282E3E] dark:bg-[#2E3856] text-white text-sm font-semibold shadow-lg">
          {toastMsg}
        </div>
      )}
    </MainLayout>
  );
}
