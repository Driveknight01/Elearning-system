import { create } from 'zustand';

const STORAGE_PREFIX = 'smartflash_teacher_classes_';

function readStoredClasses(userId) {
  if (!userId) return [];
  try {
    const raw = localStorage.getItem(`${STORAGE_PREFIX}${userId}`);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeStoredClasses(userId, list) {
  if (!userId) return;
  try {
    localStorage.setItem(`${STORAGE_PREFIX}${userId}`, JSON.stringify(list));
  } catch {
    // Ignore storage quota errors
  }
}

function generateInviteCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = '';
  for (let i = 0; i < 6; i += 1) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}

export const useClassStore = create((set, get) => ({
  classes: [],
  loadedForUserId: null,

  loadClasses: (userId) => {
    if (!userId) {
      set({ classes: [], loadedForUserId: null });
      return;
    }
    const list = readStoredClasses(userId);
    set({ classes: list, loadedForUserId: userId });
  },

  resetClasses: () => set({ classes: [], loadedForUserId: null }),

  addClass: (userId, { name, schoolName = '' }) => {
    const newClass = {
      id: String(Date.now()),
      name: name.trim(),
      schoolName: schoolName.trim(),
      inviteCode: generateInviteCode(),
      createdAt: new Date().toISOString(),
      sets: [],
      members: [],
    };
    const next = [newClass, ...get().classes];
    writeStoredClasses(userId, next);
    set({ classes: next, loadedForUserId: userId });
    return newClass;
  },

  deleteClass: (userId, classId) => {
    const next = get().classes.filter((c) => String(c.id) !== String(classId));
    writeStoredClasses(userId, next);
    set({ classes: next });
  },

  addPendingInvites: (userId, classId, emails) => {
    const cleaned = Array.from(
      new Set(
        emails
          .map((e) => e.trim().toLowerCase())
          .filter(Boolean)
      )
    );
    if (cleaned.length === 0) return 0;

    let addedCount = 0;
    const now = new Date().toISOString();
    const next = get().classes.map((c) => {
      if (String(c.id) !== String(classId)) return c;
      const existing = Array.isArray(c.pendingInvites) ? c.pendingInvites : [];
      const existingSet = new Set(existing.map((i) => i.email.toLowerCase()));
      const newItems = [];
      for (const email of cleaned) {
        if (!existingSet.has(email)) {
          existingSet.add(email);
          newItems.push({ email, invitedAt: now, status: 'pending' });
          addedCount += 1;
        }
      }
      return {
        ...c,
        pendingInvites: [...newItems, ...existing],
      };
    });
    writeStoredClasses(userId, next);
    set({ classes: next });
    return addedCount;
  },

  removePendingInvite: (userId, classId, email) => {
    const target = email.toLowerCase();
    const next = get().classes.map((c) => {
      if (String(c.id) !== String(classId)) return c;
      const existing = Array.isArray(c.pendingInvites) ? c.pendingInvites : [];
      return {
        ...c,
        pendingInvites: existing.filter((i) => i.email.toLowerCase() !== target),
      };
    });
    writeStoredClasses(userId, next);
    set({ classes: next });
  },
}));
