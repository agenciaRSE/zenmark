
import React from 'react';
import { Bookmark, Shield, Zap, Globe, ArrowRight, Rocket, Download, CheckCircle2 } from 'lucide-react';
import { LegalSection } from '../types';

interface LandingProps {
  onRegister: () => void;
  onLogin: () => void;
  onOpenLegal?: (section: LegalSection) => void;
  onOpenTeams?: () => void;
}

const Landing: React.FC<LandingProps> = ({ onRegister, onLogin, onOpenLegal, onOpenTeams }) => {
  const whyZenmarkItems = [
    "Decentralized bookmark storage",
    "Open-source transparency",
    "No tracking or analytics",
    "Works offline-first",
    "Self-hosted option available"
  ];

  return (
    <div className="relative min-h-screen bg-black overflow-hidden selection:bg-white selection:text-black font-inter">
      {/* Background radial gradient decoration */}
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[1000px] h-[600px] bg-white/[0.02] blur-[120px] rounded-full -z-10 pointer-events-none" />
      
      <div className="relative z-10 bg-grid min-h-screen flex flex-col">
        <nav className="container mx-auto px-6 h-24 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-white flex items-center justify-center shadow-[0_0_20px_rgba(255,255,255,0.15)]">
              <span className="text-black font-bold text-sm">Z</span>
            </div>
            <span className="text-white font-bold tracking-tight text-xl">ZenMark</span>
          </div>
          
          <div className="flex items-center gap-8">
            <button 
              onClick={onOpenTeams}
              className="hidden md:flex items-center gap-2 px-4 py-2 rounded-xl border border-white/5 bg-white/5 hover:bg-white/10 transition-all text-xs font-black uppercase tracking-widest group"
            >
              <Rocket size={14} className="text-zinc-400 group-hover:text-white group-hover:animate-bounce transition-colors" />
              <span>ZenMark Teams</span>
            </button>
            <button 
              onClick={onLogin}
              className="text-xs uppercase font-bold tracking-widest text-zinc-400 hover:text-white transition-colors"
            >
              Sign In
            </button>
          </div>
        </nav>

        <header className="container mx-auto px-6 pt-20 pb-24 text-center">
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full border border-white/10 bg-white/5 text-[10px] font-bold uppercase tracking-[0.2em] text-zinc-400 mb-10 shimmer">
            <Shield size={12} className="text-white" />
            <span>ZenMark 2.1 — Encrypted Cross-Browser Bookmark Manager</span>
          </div>
          
          <h1 className="text-6xl md:text-9xl font-black tracking-tighter mb-8 bg-gradient-to-b from-white to-zinc-500 bg-clip-text text-transparent leading-[1] pb-2">
            The Sovereign<br />Bookmark<br />Vault.
          </h1>
          
          <p className="max-w-xl mx-auto text-zinc-500 text-lg md:text-xl mb-14 leading-relaxed font-medium">
            Break free from Chrome, Firefox, and Safari silos. Sync your bookmarks across all browsers with end-to-end encryption and true data ownership.
          </p>
          
          <div className="flex flex-col sm:flex-row items-center justify-center gap-6">
            <button 
              onClick={onRegister}
              className="group relative px-10 py-5 bg-white text-black font-bold rounded-2xl hover:bg-zinc-100 transition-all flex items-center gap-2 overflow-hidden shadow-[0_0_50px_rgba(255,255,255,0.1)] active:scale-95"
            >
              <span>Start Free - No Credit Card</span>
              <ArrowRight size={18} className="group-hover:translate-x-1 transition-transform" />
            </button>
            <a 
              href="https://agenciarse.com/stripe" 
              target="_blank" 
              rel="noopener noreferrer"
              className="text-sm font-bold text-zinc-500 hover:text-white transition-colors tracking-tight"
            >
              Support Open Development
            </a>
          </div>
        </header>

        {/* Features Grid */}
        <div className="container mx-auto px-6 py-12 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          <section className="p-8 rounded-[2rem] border-gradient shimmer group hover:bg-white/[0.01] transition-colors">
            <Shield className="text-white mb-6 group-hover:scale-110 transition-transform" size={24} />
            <h2 className="text-lg font-bold mb-3 text-white leading-tight">Zero-Knowledge Encryption — True Privacy</h2>
            <p className="text-zinc-500 leading-relaxed text-sm">Not even we can access your bookmarks. Military-grade end-to-end encryption. Your data remains yours, always.</p>
          </section>
          
          <section className="p-8 rounded-[2rem] border-gradient shimmer group hover:bg-white/[0.01] transition-colors">
            <Globe className="text-white mb-6 group-hover:scale-110 transition-transform" size={24} />
            <h2 className="text-lg font-bold mb-3 text-white leading-tight">Universal Cross-Browser Sync</h2>
            <p className="text-zinc-500 leading-relaxed text-sm">One extension for Chrome, Firefox, and Safari. All your bookmarks synced in real-time across every device and browser.</p>
          </section>
          
          <section className="p-8 rounded-[2rem] border-gradient shimmer group hover:bg-white/[0.01] transition-colors">
            <Download className="text-white mb-6 group-hover:scale-110 transition-transform" size={24} />
            <h2 className="text-lg font-bold mb-3 text-white leading-tight">Own Your Data — Export Anytime</h2>
            <p className="text-zinc-500 leading-relaxed text-sm">Export to JSON or HTML instantly. Import from any browser. No vendor lock-in. Your bookmarks remain portable forever.</p>
          </section>

          <section className="p-8 rounded-[2rem] border-gradient shimmer group hover:bg-white/[0.01] transition-colors">
            <Zap className="text-white mb-6 group-hover:scale-110 transition-transform" size={24} />
            <h2 className="text-lg font-bold mb-3 text-white leading-tight">Built for Power Users</h2>
            <p className="text-zinc-500 leading-relaxed text-sm">Unlimited nested folders, lightning-fast keyboard shortcuts, and instant search. Designed for professionals who demand speed.</p>
          </section>
        </div>

        {/* Why ZenMark? Section */}
        <section className="container mx-auto px-6 py-24 border-t border-white/5 mt-12">
          <div className="max-w-4xl mx-auto flex flex-col md:flex-row items-center justify-between gap-12">
            <div className="text-left">
              <h2 className="text-3xl md:text-5xl font-black text-white tracking-tighter mb-4">Why ZenMark?</h2>
              <p className="text-zinc-500 font-medium">The choice for the sovereign digital era.</p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-12 gap-y-6">
              {whyZenmarkItems.map((item, i) => (
                <div key={i} className="flex items-center gap-3 group">
                  <CheckCircle2 size={18} className="text-white/20 group-hover:text-white transition-colors" />
                  <span className="text-zinc-400 font-bold text-sm tracking-tight group-hover:text-white transition-colors">{item}</span>
                </div>
              ))}
            </div>
          </div>
        </section>

        <footer className="mt-auto py-12 border-t border-white/5 bg-black/50 backdrop-blur-xl shrink-0">
          <div className="container mx-auto px-6 flex flex-col md:flex-row justify-between items-center gap-8">
            <p className="text-zinc-600 text-[10px] font-bold uppercase tracking-[0.3em]">
              © {new Date().getFullYear()} ZenMark &bull; Sovereign Encryption
            </p>
            <div className="flex gap-8">
              <button onClick={() => onOpenLegal?.('privacy')} className="text-[10px] font-black uppercase tracking-[0.2em] text-zinc-600 hover:text-white transition-colors">Privacy</button>
              <button onClick={() => onOpenLegal?.('terms')} className="text-[10px] font-black uppercase tracking-[0.2em] text-zinc-600 hover:text-white transition-colors">Terms</button>
              <button onClick={() => onOpenLegal?.('cookies')} className="text-[10px] font-black uppercase tracking-[0.2em] text-zinc-600 hover:text-white transition-colors">Cookies</button>
            </div>
          </div>
        </footer>
      </div>
    </div>
  );
};

export default Landing;
