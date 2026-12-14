import { create } from 'zustand';

export type GlobalErrorToastMessage = {
  id: number;
  message: string;
  kind?: 'status' | 'error';
};

type GlobalErrorToastState = {
  error: GlobalErrorToastMessage | null;
  showError: (message: string) => void;
  showNotice: (message: string) => void;
  dismissError: (id: number) => void;
};

let nextToastId = 0;

export const useGlobalErrorToastStore = create<GlobalErrorToastState>((set) => ({
  error: null,
  showError: (message) => set({ error: { id: ++nextToastId, message } }),
  showNotice: (message) => set({ error: { id: ++nextToastId, message, kind: 'status' } }),
  dismissError: (id) =>
    set((state) => (state.error?.id === id ? { error: null } : state)),
}));

export function showGlobalErrorToast(message: string) {
  useGlobalErrorToastStore.getState().showError(message);
}

export function showGlobalNotice(message: string) {
  useGlobalErrorToastStore.getState().showNotice(message);
}
