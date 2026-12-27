import { create } from 'zustand';
import folderApi from '../api/folderApi';

export const useFolderStore = create((set, get) => ({
  folders: [],
  loaded: false,
  loading: false,

  fetchFolders: async (force = false) => {
    if (get().loading) return;
    if (get().loaded && !force) return;
    set({ loading: true });
    try {
      const res = await folderApi.getMyFolders({ page: 0, size: 50 });
      const content = res?.data?.content || [];
      set({ folders: content, loaded: true, loading: false });
    } catch {
      set({ loading: false });
    }
  },

  setFolders: (folders) => set({ folders: folders || [], loaded: true }),

  upsertFolder: (folder) => {
    if (!folder?.id) return;
    set((state) => {
      const exists = state.folders.some((f) => f.id === folder.id);
      if (exists) {
        return {
          folders: state.folders.map((f) => (f.id === folder.id ? { ...f, ...folder } : f)),
        };
      }
      return { folders: [folder, ...state.folders], loaded: true };
    });
  },

  removeFolder: (folderId) => {
    set((state) => ({
      folders: state.folders.filter((f) => f.id !== folderId),
    }));
  },

  resetFolders: () => set({ folders: [], loaded: false, loading: false }),
}));
