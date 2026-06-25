
import React from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  CloudIcon, 
  SparklesIcon, 
  ChartBarIcon, 
  LightBulbIcon,
  XMarkIcon,
  CheckBadgeIcon
} from '@heroicons/react/24/outline';

interface MorningBulletinProps {
  content: string;
  onClose: () => void;
}

const MorningBulletin: React.FC<MorningBulletinProps> = ({ content, onClose }) => {
  // Parse content if it follows a structure (Weather, Advice, Market, Scheme)
  // For now, it's a raw string from Gemini, let's split it by numbered points if possible
  const sections = content.split(/\d\./).filter(s => s.trim().length > 0);

  return (
    <motion.div 
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-[200] bg-stone-950/90 backdrop-blur-2xl flex items-center justify-center p-4 md:p-8"
    >
      <motion.div 
        initial={{ scale: 0.9, y: 40, opacity: 0 }}
        animate={{ scale: 1, y: 0, opacity: 1 }}
        className="bg-white w-full max-w-2xl rounded-[48px] shadow-[0_32px_128px_-16px_rgba(0,0,0,0.3)] overflow-hidden flex flex-col border border-stone-100 relative"
      >
        <div className="absolute top-0 right-0 w-48 h-48 bg-green-50 rounded-bl-full -mr-16 -mt-16 pointer-events-none opacity-50" />
        
        <div className="px-10 py-10 overflow-y-auto max-h-[85vh] relative z-10 scrollbar-hide">
          <div className="flex items-center justify-between mb-8">
            <div className="flex items-center gap-4">
              <div className="p-4 bg-linear-to-br from-green-600 to-green-800 text-white rounded-[24px] shadow-xl shadow-green-900/20">
                <SparklesIcon className="w-8 h-8" />
              </div>
              <div>
                <h2 className="text-3xl font-outfit font-black text-stone-900 tracking-tight">Krutha Bulletin</h2>
                <p className="text-stone-400 text-[10px] font-black uppercase tracking-[0.2em]">Morning Wisdom • {new Date().toLocaleDateString()}</p>
              </div>
            </div>
            <button 
              onClick={onClose}
              className="p-3 bg-stone-100 text-stone-500 hover:bg-stone-200 hover:text-stone-900 rounded-2xl transition-all"
            >
              <XMarkIcon className="w-6 h-6" />
            </button>
          </div>

          <div className="space-y-6">
            {sections.map((section, idx) => {
              const icons = [<CloudIcon key="cloud" />, <CheckBadgeIcon key="badge" />, <ChartBarIcon key="bar" />, <LightBulbIcon key="bulb" />];
              const titles = ["Weather Forecast", "Crop Advice", "Market Rate", "Weekly Scheme"];
              const colors = ["text-blue-600 bg-blue-50", "text-green-600 bg-green-50", "text-amber-600 bg-amber-50", "text-purple-600 bg-purple-50"];
              
              const iconIdx = idx % 4;
              
              return (
                <motion.div 
                  key={idx}
                  initial={{ x: -20, opacity: 0 }}
                  animate={{ x: 0, opacity: 1 }}
                  transition={{ delay: idx * 0.1 }}
                  className="flex gap-6 group"
                >
                  <div className={`w-14 h-14 shrink-0 rounded-2xl flex items-center justify-center transition-transform group-hover:scale-110 ${colors[iconIdx]}`}>
                    {React.cloneElement(icons[iconIdx] as React.ReactElement<any>, { className: "w-8 h-8" })}
                  </div>
                  <div className="pt-1">
                    <h4 className="text-sm font-black uppercase tracking-widest text-stone-400 mb-1">{titles[iconIdx]}</h4>
                    <p className="text-stone-700 font-medium leading-relaxed">{section.trim()}</p>
                  </div>
                </motion.div>
              );
            })}
          </div>

          <button 
            onClick={onClose}
            className="mt-12 w-full p-5 bg-stone-900 text-white rounded-[24px] font-outfit font-extrabold uppercase tracking-[0.2em] flex items-center justify-center gap-3 hover:bg-green-700 transition-all shadow-xl shadow-stone-900/20 active:scale-[0.98]"
          >
            Dhanyavad Guru Ji
          </button>
        </div>
      </motion.div>
    </motion.div>
  );
};

export default MorningBulletin;
