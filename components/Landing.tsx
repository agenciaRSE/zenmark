
import React from 'react';
import { Shield, Mail, Globe, ArrowRight, Download, CheckCircle2 } from 'lucide-react';
import { LegalSection } from '../types';

interface LandingProps {
  onRegister: () => void;
  onLogin: () => void;
  onOpenLegal?: (section: LegalSection) => void;
}

const Landing: React.FC<LandingProps> = ({ onRegister, onLogin, onOpenLegal }) => {
  const whyZenmarkItems = [
    "No passwords to leak",
    "Encrypted before it leaves your device",
    "No tracking, no ads, no analytics",
    "Export everything, any time"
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
          
          <button
            onClick={onLogin}
            className="px-4 py-3 text-sm font-semibold text-zinc-300 hover:text-white transition-colors"
          >
            Sign in
          </button>
        </nav>

        <header className="container mx-auto px-6 pt-20 pb-24 text-center">
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full border border-white/10 bg-white/5 text-[10px] font-bold uppercase tracking-[0.2em] text-zinc-400 mb-10 shimmer">
            <Shield size={12} className="text-white" />
            <span>End-to-end encrypted bookmarks</span>
          </div>
          
          <h1 className="text-5xl sm:text-6xl md:text-7xl font-black tracking-tighter mb-8 bg-gradient-to-b from-white to-zinc-500 bg-clip-text text-transparent leading-[1] pb-2">
            Your bookmarks.<br />Every browser.<br />Every phone.
          </h1>
          
          <p className="max-w-xl mx-auto text-zinc-500 text-lg md:text-xl mb-14 leading-relaxed font-medium">
            Import them once from Chrome, Brave, Edge or Firefox. Open them anywhere, even on a phone browser with no extensions. Encrypted on your device: we cannot read them.
          </p>
          
          <div className="flex flex-col sm:flex-row items-center justify-center gap-6">
            <button 
              onClick={onRegister}
              className="group relative px-10 py-5 bg-white text-black font-bold rounded-2xl hover:bg-zinc-100 transition-all flex items-center gap-2 overflow-hidden shadow-[0_0_50px_rgba(255,255,255,0.1)] active:scale-95"
            >
              <span>Get started free</span>
              <ArrowRight size={18} className="group-hover:translate-x-1 transition-transform" />
            </button>
          </div>
        </header>

        {/* Features Grid */}
        <div className="container mx-auto px-6 py-12 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          <section className="p-8 rounded-[2rem] border-gradient shimmer group hover:bg-white/[0.01] transition-colors">
            <Shield className="text-white mb-6 group-hover:scale-110 transition-transform" size={24} />
            <h2 className="text-lg font-bold mb-3 text-white leading-tight">Only you can read them</h2>
            <p className="text-zinc-500 leading-relaxed text-sm">Bookmarks are encrypted with AES-256 on your device, with a passphrase we never see. Our servers only hold ciphertext.</p>
          </section>
          
          <section className="p-8 rounded-[2rem] border-gradient shimmer group hover:bg-white/[0.01] transition-colors">
            <Globe className="text-white mb-6 group-hover:scale-110 transition-transform" size={24} />
            <h2 className="text-lg font-bold mb-3 text-white leading-tight">Any browser, any phone</h2>
            <p className="text-zinc-500 leading-relaxed text-sm">The extension brings in your Chrome, Brave or Edge bookmarks. On your phone, open zenmark.one in any browser.</p>
          </section>
          
          <section className="p-8 rounded-[2rem] border-gradient shimmer group hover:bg-white/[0.01] transition-colors">
            <Download className="text-white mb-6 group-hover:scale-110 transition-transform" size={24} />
            <h2 className="text-lg font-bold mb-3 text-white leading-tight">Yours to take away</h2>
            <p className="text-zinc-500 leading-relaxed text-sm">Import the HTML file any browser exports. Export yours the same way, whenever you want. No lock-in.</p>
          </section>

          <section className="p-8 rounded-[2rem] border-gradient shimmer group hover:bg-white/[0.01] transition-colors">
            <Mail className="text-white mb-6 group-hover:scale-110 transition-transform" size={24} />
            <h2 className="text-lg font-bold mb-3 text-white leading-tight">No password</h2>
            <p className="text-zinc-500 leading-relaxed text-sm">Sign in with a link or code sent to your email. Nothing to remember except your vault passphrase.</p>
          </section>
        </div>

        {/* Why ZenMark? Section */}
        <section className="container mx-auto px-6 py-24 border-t border-white/5 mt-12">
          <div className="max-w-4xl mx-auto flex flex-col md:flex-row items-center justify-between gap-12">
            <div className="text-left">
              <h2 className="text-3xl md:text-5xl font-black text-white tracking-tighter mb-4">Why ZenMark?</h2>
              <p className="text-zinc-500 font-medium">Private by design, simple to use.</p>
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
              © {new Date().getFullYear()} ZenMark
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
