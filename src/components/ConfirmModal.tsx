import React from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { AlertTriangle, X } from 'lucide-react';

interface ConfirmModalProps {
  isOpen: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  onConfirm: () => void;
  onCancel: () => void;
  variant?: 'danger' | 'warning' | 'info';
}

export default function ConfirmModal({
  isOpen,
  title,
  message,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  onConfirm,
  onCancel,
  variant = 'danger'
}: ConfirmModalProps) {
  if (!isOpen) return null;

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 0.95 }}
          className="w-full max-w-md bg-[#151619] border border-white/10 rounded-2xl overflow-hidden shadow-2xl"
        >
          <div className="p-6 space-y-4">
            <div className="flex items-center gap-3">
              <div className={`p-2 rounded-lg ${
                variant === 'danger' ? 'bg-red-500/10 text-red-500' : 
                variant === 'warning' ? 'bg-orange-500/10 text-orange-500' : 
                'bg-blue-500/10 text-blue-500'
              }`}>
                <AlertTriangle className="w-6 h-6" />
              </div>
              <h3 className="text-lg font-bold text-white">{title}</h3>
            </div>
            
            <p className="text-white/60 text-sm leading-relaxed">
              {message}
            </p>

            <div className="flex gap-3 pt-2">
              <button
                onClick={onCancel}
                className="flex-1 px-4 py-2.5 rounded-xl bg-white/5 hover:bg-white/10 text-white font-medium transition-all"
              >
                {cancelLabel}
              </button>
              <button
                onClick={onConfirm}
                className={`flex-1 px-4 py-2.5 rounded-xl font-bold transition-all shadow-lg ${
                  variant === 'danger' ? 'bg-red-600 hover:bg-red-500 shadow-red-900/20' : 
                  variant === 'warning' ? 'bg-orange-600 hover:bg-orange-500 shadow-orange-900/20' : 
                  'bg-blue-600 hover:bg-blue-500 shadow-blue-900/20'
                } text-white`}
              >
                {confirmLabel}
              </button>
            </div>
          </div>
          
          <button 
            onClick={onCancel}
            className="absolute top-4 right-4 p-1 hover:bg-white/10 rounded-lg transition-colors"
          >
            <X className="w-4 h-4 text-white/40" />
          </button>
        </motion.div>
      </div>
    </AnimatePresence>
  );
}
