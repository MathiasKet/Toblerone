import React, { useState } from 'react';
import { X, Check } from 'lucide-react';

interface ReserveModalProps {
  open: boolean;
  onClose: () => void;
}

export const ReserveModal: React.FC<ReserveModalProps> = ({ open, onClose }) => {
  const [email, setEmail] = useState('');
  const [submitted, setSubmitted] = useState(false);

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) return;
    setSubmitted(true);
  };

  const handleClose = () => {
    setSubmitted(false);
    setEmail('');
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-[125] flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Toblerone Swiss Reserve Early Access"
    >
      <div className="absolute inset-0 bg-black/60" onClick={handleClose} />
      <div className="relative z-10 w-full max-w-md overflow-hidden rounded-3xl bg-[#191A1E] text-[#F5EFE6] shadow-2xl">
        <div className="relative h-48 w-full overflow-hidden">
          <img
            src="/src/assets/images/toblerone_swiss_atelier_1795524575507.jpg"
            alt="Original Toblerone Swiss triangular chocolate collection"
            referrerPolicy="no-referrer"
            className="h-full w-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#191A1E] via-[#191A1E]/40 to-transparent" />
          <button
            type="button"
            onClick={handleClose}
            aria-label="Close modal"
            className="absolute right-4 top-4 flex h-9 w-9 items-center justify-center rounded-full bg-black/50 text-white transition-colors hover:bg-black/75 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="px-7 pb-7 pt-2">
          {submitted ? (
            <div className="py-4 text-center">
              <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-[#E5BC46] text-[#1C1714]">
                <Check className="h-6 w-6 stroke-[2.5]" />
              </div>
              <h3 className="disp text-2xl text-[#F5EFE6]">YOU’RE ON THE LIST</h3>
              <p className="mt-2 text-sm text-[#F5EFE6]/70">
                We’ll notify <span className="font-mono text-[#E5BC46]">{email}</span> first when Bern limited-batch flavours & giant 4.5kg bars drop.
              </p>
              <button
                type="button"
                onClick={handleClose}
                className="mt-6 w-full rounded-full bg-[#E5BC46] py-3 text-sm font-bold text-[#1C1714] cursor-pointer"
              >
                Back to Toblerone
              </button>
            </div>
          ) : (
            <>
              <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-[#E5BC46]">
                BERN RESERVE · LIMITED DROPS
              </p>
              <h3 className="disp mt-1.5 text-3xl text-[#F5EFE6]">FIRST DIBS ON NEW PEAKS</h3>
              <p className="mt-2.5 text-sm leading-relaxed text-[#F5EFE6]/72">
                Get early access to seasonal Swiss batches, personalized triangular sleeves, and 15% off your first Alpine 3-Pack.
              </p>
              <form onSubmit={handleSubmit} className="mt-5 space-y-3">
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full rounded-full border border-white/15 bg-white/10 px-4 py-3 text-sm text-white placeholder:text-white/40 focus:border-[#E5BC46] focus:outline-none"
                />
                <button
                  type="submit"
                  className="w-full rounded-full bg-[#E5BC46] py-3.5 text-sm font-bold text-[#1C1714] transition-transform hover:scale-[1.01] active:scale-[0.99] cursor-pointer"
                >
                  Join Swiss Reserve
                </button>
              </form>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
