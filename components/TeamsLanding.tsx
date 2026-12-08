
import React from 'react';
import { ArrowLeft, Rocket, Users, ShieldCheck, Share2, Crown, Zap, Check } from 'lucide-react';

interface TeamsLandingProps {
  onBack: () => void;
  onRegister: () => void;
  onLogin: () => void;
}

const TeamsLanding: React.FC<TeamsLandingProps> = ({ onBack, onRegister, onLogin }) => {
  return (
    <div className="relative min-h-screen bg-black overflow-hidden selection:bg-white selection:text-black">
      {/* Background radial gradient decoration */}
      <div className="absolute top-0 right-0 w-[800px] h-[800px] bg-white/[0.02] blur-[150px] rounded-full -z-10 pointer-events-none translate-x-1/4 -translate-y-1/4" />
      
      <div className="relative z-10 bg-grid min-h-screen">
        <nav className="container mx-auto px-6 h-24 flex items-center justify-between">
          <div className="flex items-center gap-6">
            <button 
              onClick={onBack}
              className="flex items-center gap-2 text-zinc-500 hover:text-white transition-all group"
            >
              <ArrowLeft size={18} className="group-hover:-translate-x-1 transition-transform" />
              <span className="text-[10px] font-black uppercase tracking-[0.2em]">Back to Personal</span>
            </button>
            <div className="hidden md:flex items-center gap-2">
              <div className="w-6 h-6 rounded-lg bg-white flex items-center justify-center">
                <span className="text-black font-black text-[10px]">Z</span>
              </div>
              <span className="text-white font-bold tracking-tight text-sm">ZenMark Teams</span>
            </div>
          </div>
          <div className="flex items-center">
            <button 
              onClick={onLogin}
              className="text-xs uppercase font-bold tracking-widest text-zinc-400 hover:text-white transition-colors"
            >
              Sign In
            </button>
          </div>
        </nav>

        <main className="container mx-auto px-6 pt-16 pb-32">
          <div className="max-w-4xl mx-auto text-center mb-24">
            <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full border border-emerald-500/20 bg-emerald-500/5 text-[10px] font-black uppercase tracking-[0.2em] text-emerald-400 mb-8 shimmer">
              <Crown size={12} />
              <span>Enterprise Grade Sovereignty</span>
            </div>
            
            <h1 className="text-6xl md:text-8xl font-black tracking-tighter mb-8 text-white leading-tight">
              Shared Knowledge.<br />
              <span className="bg-gradient-to-r from-zinc-200 to-zinc-600 bg-clip-text text-transparent">Zero Compromise.</span>
            </h1>
            
            <p className="text-zinc-500 text-lg md:text-xl mb-12 leading-relaxed max-w-2xl mx-auto font-medium">
              Synchronize your team's intelligence with peer-to-peer encrypted collections. Designed for research labs, agencies, and high-stakes organizations.
            </p>

            <div className="flex flex-col md:flex-row items-center justify-center gap-4">
               <button 
                onClick={onRegister}
                className="w-full md:w-auto px-12 py-5 bg-white text-black font-black rounded-2xl hover:bg-zinc-200 transition-all flex items-center justify-center gap-3 shadow-[0_0_50px_rgba(255,255,255,0.1)] active:scale-95"
              >
                <Rocket size={18} />
                <span className="text-xs uppercase tracking-widest">Start 7-Day Trial</span>
              </button>
              <div className="px-6 py-4 rounded-2xl border border-white/5 bg-white/[0.02] flex flex-col items-center md:items-start">
                 <span className="text-[10px] font-black uppercase tracking-widest text-emerald-400 mb-1">NO CREDIT CARD REQUIRED</span>
                 <div className="flex items-baseline gap-1">
                    <span className="text-2xl font-black text-white">7-Day Free Trial</span>
                 </div>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8 mb-32">
            <div className="p-10 rounded-[3rem] border-gradient bg-zinc-950/20 group hover:bg-white/[0.01] transition-all">
              <div className="w-14 h-14 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-center text-white mb-8 group-hover:scale-110 transition-transform">
                <Share2 size={24} />
              </div>
              <h3 className="text-xl font-bold mb-4 text-white">Encrypted Handshake</h3>
              <p className="text-zinc-500 text-sm leading-relaxed">Share folders with specific members using asymmetrical encryption. Content is only visible to verified team identities.</p>
              <ul className="mt-8 space-y-3">
                 <li className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-widest text-zinc-400">
                    <Check size={12} className="text-emerald-500" /> Granular Permissions
                 </li>
                 <li className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-widest text-zinc-400">
                    <Check size={12} className="text-emerald-500" /> Multi-user Sync
                 </li>
              </ul>
            </div>

            <div className="p-10 rounded-[3rem] border-gradient bg-zinc-950/20 group hover:bg-white/[0.01] transition-all relative overflow-hidden">
              <div className="absolute top-0 right-0 p-8">
                 <Zap size={40} className="text-white/5" />
              </div>
              <div className="w-14 h-14 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-center text-white mb-8 group-hover:scale-110 transition-transform">
                <Users size={24} />
              </div>
              <h3 className="text-xl font-bold mb-4 text-white">Centralized Control</h3>
              <p className="text-zinc-500 text-sm leading-relaxed">Unified billing and member management. Provision or revoke access instantly while maintaining data sovereignty.</p>
              <ul className="mt-8 space-y-3">
                 <li className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-widest text-zinc-400">
                    <Check size={12} className="text-emerald-500" /> Admin Dashboard
                 </li>
                 <li className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-widest text-zinc-400">
                    <Check size={12} className="text-emerald-500" /> Domain Whitelisting
                 </li>
              </ul>
            </div>

            <div className="p-10 rounded-[3rem] border-gradient bg-zinc-950/20 group hover:bg-white/[0.01] transition-all">
              <div className="w-14 h-14 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-center text-white mb-8 group-hover:scale-110 transition-transform">
                <ShieldCheck size={24} />
              </div>
              <h3 className="text-xl font-bold mb-4 text-white">Full Compliance</h3>
              <p className="text-zinc-500 text-sm leading-relaxed">Automatic audit logs for security compliance without compromising the Zero-Knowledge nature of your data.</p>
              <ul className="mt-8 space-y-3">
                 <li className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-widest text-zinc-400">
                    <Check size={12} className="text-emerald-500" /> Priority 24/7 Support
                 </li>
                 <li className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-widest text-zinc-400">
                    <Check size={12} className="text-emerald-500" /> Custom SLAs
                 </li>
              </ul>
            </div>
          </div>

          <div className="p-12 md:p-20 rounded-[4rem] border-gradient bg-white/[0.02] text-center relative overflow-hidden shimmer">
             <div className="relative z-10">
                <h2 className="text-4xl font-black text-white mb-6">Join the Private Web.</h2>
                <p className="text-zinc-500 mb-12 max-w-xl mx-auto">Lock in the Early Adopter rate of 30€/year forever. Limited to the first 100 teams.</p>
                <button 
                  onClick={onRegister}
                  className="px-12 py-5 bg-white text-black font-black rounded-2xl hover:bg-zinc-200 transition-all active:scale-95 text-xs uppercase tracking-widest"
                >
                  Reserve Your Workspace
                </button>
             </div>
             {/* Decorative background element */}
             <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-full h-full bg-gradient-to-b from-white/[0.03] to-transparent pointer-events-none" />
          </div>
        </main>

        <footer className="py-20 text-center border-t border-white/5">
           <p className="text-zinc-700 text-[10px] font-black uppercase tracking-[0.4em]">ZenMark Teams &bull; Enterprise Protocol 1.0</p>
        </footer>
      </div>
    </div>
  );
};

export default TeamsLanding;
