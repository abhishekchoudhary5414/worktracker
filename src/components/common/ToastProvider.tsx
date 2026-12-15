'use client';

import React, { createContext, useCallback, useContext, useState } from 'react';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import ErrorIcon from '@mui/icons-material/Error';
import InfoOutlinedIcon from '@mui/icons-material/InfoOutlined';
import { Modal } from './Modal';

type ToastType = 'success' | 'error' | 'info';

interface ActionModalState {
  message: string;
  type: ToastType;
}

interface ToastContextValue {
  showToast: (message: string, type?: ToastType) => void;
}

const ToastContext = createContext<ToastContextValue | undefined>(undefined);

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [modalState, setModalState] = useState<ActionModalState | null>(null);

  const showToast = useCallback((message: string, type: ToastType = 'info') => {
    setModalState({ message, type });
  }, []);

  const titleMap: Record<ToastType, string> = {
    success: 'Success',
    error: 'Error',
    info: 'Notice',
  };

  return (
    <ToastContext.Provider value={{ showToast }}>
      {children}
      <Modal
        isOpen={Boolean(modalState)}
        onClose={() => setModalState(null)}
        title={modalState ? titleMap[modalState.type] : 'Notice'}
      >
        {modalState && (
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              textAlign: 'center',
              gap: 14,
              padding: '8px 0',
            }}
          >
            {modalState.type === 'success' && (
              <CheckCircleIcon
                style={{ fontSize: 44, color: 'var(--success)' }}
              />
            )}
            {modalState.type === 'error' && (
              <ErrorIcon
                style={{ fontSize: 44, color: 'var(--danger)' }}
              />
            )}
            {modalState.type === 'info' && (
              <InfoOutlinedIcon
                style={{ fontSize: 44, color: 'var(--primary)' }}
              />
            )}
            <p style={{ fontSize: '0.95rem', color: 'var(--foreground)' }}>
              {modalState.message}
            </p>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => setModalState(null)}
              style={{ minWidth: 100, marginTop: 4 }}
            >
              OK
            </button>
          </div>
        )}
      </Modal>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    throw new Error('useToast must be used within ToastProvider');
  }
  return ctx;
}
