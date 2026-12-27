import React, { useEffect } from 'react';
import { Routes, Route } from 'react-router-dom';
import HomePage from './pages/HomePage';
import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';
import UserProfilePage from './pages/UserProfilePage';
import AchievementsPage from './pages/AchievementsPage';
import SettingsPage from './pages/SettingsPage';
import LandingExplorePage from './pages/LandingExplorePage';
import LibraryPage from './pages/LibraryPage';
import FolderDetailPage from './pages/FolderDetailPage';
import StudyGroupsPage from './pages/StudyGroupsPage';
import StudyGroupDetailPage from './pages/StudyGroupDetailPage';
import SetEditorPage from './pages/SetEditorPage';
import SetDetailPage from './pages/SetDetailPage';
import FlashcardStudyPage from './pages/FlashcardStudyPage';
import AdaptiveLearnPage from './pages/AdaptiveLearnPage';
import WriteModePage from './pages/WriteModePage';
import SpellModePage from './pages/SpellModePage';
import TestPage from './pages/TestPage';
import MatchGamePage from './pages/MatchGamePage';
import BlastGamePage from './pages/BlastGamePage';
import BlocksGamePage from './pages/BlocksGamePage';
import GemsGamePage from './pages/GemsGamePage';
import LiveGameSelectPage from './pages/LiveGameSelectPage';
import LiveJoinPage from './pages/LiveJoinPage';
import LiveLobbyPage from './pages/LiveLobbyPage';
import StudyWithFriendsPage from './pages/StudyWithFriendsPage';
import GamesHubPage from './pages/GamesHubPage';
import ClassroomDetailPage from './pages/ClassroomDetailPage';
import ProtectedRoute from './routes/ProtectedRoute';
import MainLayout from './components/layout/MainLayout';
import { useAuthStore } from './store/useAuthStore';
import { useThemeStore } from './store/useThemeStore';

function RolePlaceholder({ title, description }) {
  return (
    <MainLayout>
      <div className="max-w-4xl mx-auto px-4 py-16 flex items-center justify-center">
        <div className="bg-white dark:bg-[#202140] rounded-2xl border border-[#EDEFF4] dark:border-[#2E3856] p-8 max-w-md w-full text-center shadow-sm">
          <h2 className="text-2xl font-extrabold text-[#282E3E] dark:text-white">{title}</h2>
          <p className="mt-2 text-sm text-[#586380] dark:text-[#A8B1D1]">{description}</p>
        </div>
      </div>
    </MainLayout>
  );
}

function App() {
  const { accessToken, user, fetchCurrentUser } = useAuthStore();
  useThemeStore();

  useEffect(() => {
    if (accessToken && !user) {
      fetchCurrentUser();
    }
  }, [accessToken, user, fetchCurrentUser]);

  return (
    <Routes>
      {/* Public / Guest Routes */}
      <Route path="/" element={<HomePage />} />
      <Route path="/explore" element={<LandingExplorePage />} />
      <Route path="/login" element={<LoginPage />} />
      <Route path="/register" element={<RegisterPage />} />
      <Route path="/users/:username" element={<UserProfilePage />} />
      <Route path="/achievements" element={<AchievementsPage />} />
      <Route path="/sets/share/:shareToken" element={<SetDetailPage />} />
      <Route path="/sets/share/:shareToken/flashcards" element={<FlashcardStudyPage />} />
      <Route path="/sets/share/:shareToken/learn" element={<AdaptiveLearnPage />} />
      <Route path="/sets/share/:shareToken/write" element={<WriteModePage />} />
      <Route path="/sets/share/:shareToken/spell" element={<SpellModePage />} />
      <Route path="/sets/share/:shareToken/test" element={<TestPage />} />
      <Route path="/sets/share/:shareToken/match" element={<MatchGamePage />} />
      <Route path="/sets/share/:shareToken/blast" element={<BlastGamePage />} />
      <Route path="/sets/share/:shareToken/blocks" element={<BlocksGamePage />} />
      <Route path="/sets/share/:shareToken/gems" element={<GemsGamePage />} />
      <Route path="/sets/share/:shareToken/live" element={<LiveGameSelectPage />} />
      <Route path="/sets/share/:shareToken/live/classic" element={<LiveLobbyPage />} />
      <Route path="/sets/share/:shareToken/live/blast" element={<LiveLobbyPage />} />
      <Route path="/sets/share/:shareToken/live/match" element={<LiveLobbyPage />} />
      <Route path="/sets/share/:shareToken/study-friends" element={<StudyWithFriendsPage />} />
      <Route path="/sets/:id" element={<SetDetailPage />} />
      <Route path="/sets/:id/flashcards" element={<FlashcardStudyPage />} />
      <Route path="/sets/:id/learn" element={<AdaptiveLearnPage />} />
      <Route path="/sets/:id/write" element={<WriteModePage />} />
      <Route path="/sets/:id/spell" element={<SpellModePage />} />
      <Route path="/sets/:id/test" element={<TestPage />} />
      <Route path="/sets/:id/match" element={<MatchGamePage />} />
      <Route path="/sets/:id/blast" element={<BlastGamePage />} />
      <Route path="/sets/:id/blocks" element={<BlocksGamePage />} />
      <Route path="/sets/:id/gems" element={<GemsGamePage />} />
      <Route path="/sets/:id/live" element={<LiveGameSelectPage />} />
      <Route path="/sets/:id/live/classic" element={<LiveLobbyPage />} />
      <Route path="/sets/:id/live/blast" element={<LiveLobbyPage />} />
      <Route path="/sets/:id/live/match" element={<LiveLobbyPage />} />
      <Route path="/sets/:id/study-friends" element={<StudyWithFriendsPage />} />
      <Route path="/study-friends" element={<StudyWithFriendsPage />} />
      <Route path="/games" element={<GamesHubPage />} />
      <Route path="/live/join" element={<LiveJoinPage />} />
      <Route path="/live/join/:pinCode" element={<LiveJoinPage />} />
      <Route path="/live/room/:pinCode" element={<LiveLobbyPage />} />

      {/* Authenticated Learner / Teacher / Admin Routes */}
      <Route
        path="/settings"
        element={
          <ProtectedRoute allowedRoles={['USER', 'TEACHER', 'ADMIN']}>
            <SettingsPage />
          </ProtectedRoute>
        }
      />

      <Route
        path="/library"
        element={
          <ProtectedRoute allowedRoles={['USER', 'TEACHER', 'ADMIN']}>
            <LibraryPage />
          </ProtectedRoute>
        }
      />

      <Route
        path="/folders/:folderId"
        element={
          <ProtectedRoute allowedRoles={['USER', 'TEACHER', 'ADMIN']}>
            <FolderDetailPage />
          </ProtectedRoute>
        }
      />

      <Route
        path="/study-groups"
        element={
          <ProtectedRoute allowedRoles={['USER', 'TEACHER', 'ADMIN']}>
            <StudyGroupsPage />
          </ProtectedRoute>
        }
      />

      <Route
        path="/study-groups/join/:inviteCode"
        element={
          <ProtectedRoute allowedRoles={['USER', 'TEACHER', 'ADMIN']}>
            <StudyGroupsPage />
          </ProtectedRoute>
        }
      />

      <Route
        path="/study-groups/:groupId"
        element={
          <ProtectedRoute allowedRoles={['USER', 'TEACHER', 'ADMIN']}>
            <StudyGroupDetailPage />
          </ProtectedRoute>
        }
      />

      <Route
        path="/sets/create"
        element={
          <ProtectedRoute allowedRoles={['USER', 'TEACHER', 'ADMIN']}>
            <SetEditorPage />
          </ProtectedRoute>
        }
      />

      <Route
        path="/sets/:id/edit"
        element={
          <ProtectedRoute allowedRoles={['USER', 'TEACHER', 'ADMIN']}>
            <SetEditorPage />
          </ProtectedRoute>
        }
      />

      {/* Teacher + Admin Routes */}
      <Route
        path="/classes/:classId"
        element={
          <ProtectedRoute allowedRoles={['TEACHER', 'ADMIN']}>
            <ClassroomDetailPage />
          </ProtectedRoute>
        }
      />

      <Route
        path="/teacher"
        element={
          <ProtectedRoute allowedRoles={['TEACHER', 'ADMIN']}>
            <RolePlaceholder
              title="Không gian Giáo viên"
              description="Quản lý lớp học & chỉ định hoạt động (sẽ hoàn thiện ở Phase 7)."
            />
          </ProtectedRoute>
        }
      />

      {/* Admin-only Routes */}
      <Route
        path="/admin"
        element={
          <ProtectedRoute allowedRoles={['ADMIN']}>
            <RolePlaceholder
              title="Cổng Quản trị Admin"
              description="Quản trị hệ thống & kiểm duyệt (sẽ hoàn thiện ở Phase 8)."
            />
          </ProtectedRoute>
        }
      />

      <Route
        path="*"
        element={
          <MainLayout>
            <div className="min-h-[calc(100vh-4rem)] flex items-center justify-center px-4">
              <div className="text-center">
                <h2 className="text-4xl font-extrabold text-[#282E3E] dark:text-white">404</h2>
                <p className="mt-2 text-[#586380] dark:text-[#A8B1D1]">Trang không tồn tại hoặc đang phát triển</p>
              </div>
            </div>
          </MainLayout>
        }
      />
    </Routes>
  );
}

export default App;
