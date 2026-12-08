
import React from 'react';
import { X, Shield, Scale, Cookie, ShieldCheck } from 'lucide-react';
import { LegalSection } from '../types';

interface LegalModalsProps {
  section: LegalSection;
  onClose: () => void;
}

const LegalModals: React.FC<LegalModalsProps> = ({ section, onClose }) => {
  if (!section) return null;

  const content = {
    privacy: {
      title: 'Privacy Protocol',
      icon: <Shield size={24} />,
      text: (
        <>
          <p>At ZenMark, privacy is not a feature; it is the fundamental architecture. We operate under a <strong>Zero-Knowledge</strong> mandate.</p>
          <h4 className="text-white font-bold mt-6 mb-2">Encryption Standards</h4>
          <p>Your data is encrypted client-side using 256-bit AES-GCM. Your passphrase is stretched with PBKDF2 (600,000 iterations) on your device and never sent to our servers.</p>
          <h4 className="text-white font-bold mt-6 mb-2">Data Collection</h4>
          <p>We collect only your email address for identity verification and account synchronization. We do not track your browsing habits or location. Your IP address is used only to limit abuse of the sign-in form and is not stored by us.</p>
          <h4 className="text-white font-bold mt-6 mb-2">Third Parties</h4>
          <p>We do not sell, rent, or trade your personal data. Our hosting provider (Cloudflare) stores only your encrypted vault, which cannot be decrypted without your passphrase or recovery key.</p>
        </>
      )
    },
    terms: {
      title: 'Knowledge Sovereignty Terms',
      icon: <Scale size={24} />,
      text: (
        <>
          <p>By initializing a ZenMark vault, you accept full responsibility for your digital assets.</p>
          <h4 className="text-white font-bold mt-6 mb-2">The Passphrase Rule</h4>
          <p>You are the sole custodian of your vault passphrase and recovery key. If you lose both, ZenMark cannot recover your data. We do not have "backdoors" or password reset capabilities for your encrypted vault.</p>
          <h4 className="text-white font-bold mt-6 mb-2">Permitted Use</h4>
          <p>ZenMark is provided "as is" for personal and professional knowledge management. Users are prohibited from using the platform for illegal storage of data that violates international laws.</p>
          <h4 className="text-white font-bold mt-6 mb-2">Account Termination</h4>
          <p>You may export and delete your vault at any time. Upon deletion, all encrypted data is permanently purged from our distributed nodes.</p>
        </>
      )
    },
    cookies: {
      title: 'Digital Hygiene (Cookies)',
      icon: <Cookie size={24} />,
      text: (
        <>
          <p>ZenMark follows a minimalist approach to browser storage.</p>
          <h4 className="text-white font-bold mt-6 mb-2">Essential Cookies Only</h4>
          <p>We use strictly necessary cookies to maintain your authenticated session. These are essential for the security and functionality of your vault sync.</p>
          <h4 className="text-white font-bold mt-6 mb-2">No Tracking</h4>
          <p>We do not use marketing, analytical, or third-party tracking cookies. Your session is clean, private, and focused solely on your knowledge library.</p>
          <h4 className="text-white font-bold mt-6 mb-2">Local Storage</h4>
          <p>We may use browser local storage to cache non-sensitive interface preferences for a smoother experience.</p>
        </>
      )
    }
  };

  const active = content[section];

  return (
    <div className="fixed inset-0 z-[200] flex items-center justify-center px-4">
      <div className="absolute inset-0 bg-black/90 backdrop-blur-2xl" onClick={onClose} />
      <div className="relative w-full max-w-2xl bg-zinc-950/50 border-gradient rounded-[2.5rem] p-8 md:p-12 shadow-2xl animate-in fade-in zoom-in-95 duration-300">
        <button 
          onClick={onClose}
          className="absolute top-8 right-8 p-2 rounded-xl hover:bg-white/5 text-zinc-500 hover:text-white transition-all"
        >
          <X size={20} />
        </button>

        <div className="flex items-center gap-4 mb-10">
          <div className="w-12 h-12 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-center text-white">
            {active.icon}
          </div>
          <div>
            <h2 className="text-2xl font-black text-white tracking-tight">{active.title}</h2>
            <p className="text-[10px] uppercase tracking-[0.3em] font-bold text-zinc-600">ZenMark Compliance Protocol</p>
          </div>
        </div>

        <div className="text-zinc-400 text-sm leading-relaxed max-h-[60vh] overflow-y-auto custom-scrollbar pr-4">
          {active.text}
        </div>

        <div className="mt-12 flex justify-between items-center pt-8 border-t border-white/5">
          <div className="flex items-center gap-2 text-emerald-500/50">
            <ShieldCheck size={14} />
            <span className="text-[9px] font-black uppercase tracking-widest">Verified Encrypted Session</span>
          </div>
          <button 
            onClick={onClose}
            className="px-8 py-3 bg-white text-black text-[10px] font-black uppercase tracking-widest rounded-xl hover:bg-zinc-200 transition-all active:scale-95"
          >
            Acknowledge
          </button>
        </div>
      </div>
    </div>
  );
};

export default LegalModals;
