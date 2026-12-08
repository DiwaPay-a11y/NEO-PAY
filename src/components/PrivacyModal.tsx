import React, { useEffect } from 'react';
import { X } from 'lucide-react';

interface PrivacyModalProps {
  isOpen: boolean;
  onClose: () => void;
  onAccept: () => void;
}

export function PrivacyModal({ isOpen, onClose, onAccept }: PrivacyModalProps) {
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/45 backdrop-blur-xs p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="privacy-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-md bg-white rounded-t-3xl sm:rounded-2xl shadow-xl border border-[#E5EAEE] overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Mobile sheet drag handle */}
        <div className="sm:hidden pt-3 pb-1">
          <div className="w-10 h-1.5 bg-slate-200 rounded-full mx-auto" />
        </div>

        <div className="flex items-center justify-between px-6 py-4 border-b border-[#E5EAEE]">
          <h2 id="privacy-modal-title" className="text-base font-semibold text-[#161C24]">
            User Privacy Agreement
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close privacy agreement"
            className="min-h-[44px] min-w-[44px] -mr-2 flex items-center justify-center rounded-full text-slate-500 hover:text-slate-800 hover:bg-slate-100 transition-colors focus-visible:outline-2 focus-visible:outline-[#0E8354]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="px-6 py-5 max-h-[60vh] overflow-y-auto space-y-4 text-sm leading-relaxed text-slate-600">
          <p>
            Welcome to NEO. Protecting your phone number, credentials, and session preferences is
            fundamental to how our service operates.
          </p>
          <div>
            <h3 className="font-semibold text-[#161C24] mb-1">1. Information We Collect</h3>
            <p>
              We collect only the phone number and password you provide to authenticate your
              account, along with verification codes used during registration or password recovery.
            </p>
          </div>
          <div>
            <h3 className="font-semibold text-[#161C24] mb-1">2. Remember Me &amp; Local Storage</h3>
            <p>
              When you enable Remember Me, your phone identifier is stored locally on your device so
              subsequent sign-ins are faster. You can clear this preference at any time by
              unchecking Remember Me or signing out.
            </p>
          </div>
          <div>
            <h3 className="font-semibold text-[#161C24] mb-1">3. Security &amp; Access</h3>
            <p>
              We never sell or share your personal contact details with third parties. Passwords and
              session records are used strictly to verify your identity.
            </p>
          </div>
        </div>

        <div className="px-6 py-4 bg-[#F6F9FB] border-t border-[#E5EAEE] flex items-center gap-3">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 min-h-[44px] px-4 py-2.5 rounded-full border border-[#D4DCE3] bg-white text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors focus-visible:outline-2 focus-visible:outline-[#0E8354]"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => {
              onAccept();
              onClose();
            }}
            className="flex-1 min-h-[44px] px-4 py-2.5 rounded-full bg-[#0E8354] hover:bg-[#0B6E46] text-sm font-semibold text-white transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0E8354]"
          >
            Agree &amp; Continue
          </button>
        </div>
      </div>
    </div>
  );
}
