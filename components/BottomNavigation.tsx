import React from 'react';
import { motion } from 'motion/react';
import { 
  SparklesIcon, 
  ChartBarIcon, 
  DocumentCheckIcon 
} from '@heroicons/react/24/outline';

interface BottomNavigationProps {
  activeTab: 'chat' | 'mandi' | 'schemes';
  setActiveTab: (tab: 'chat' | 'mandi' | 'schemes') => void;
  onChatReset?: () => void;
}

export const BottomNavigation: React.FC<BottomNavigationProps> = ({ 
  activeTab, 
  setActiveTab,
  onChatReset 
}) => {
  return (
    <div className="max-w-md mx-auto bg-stone-900 p-1.5 sm:p-2 rounded-[28px] sm:rounded-[32px] border border-white/10 flex items-center justify-around shadow-2xl select-none">
      {/* 1. ai chat button */}
      <button 
        onClick={() => {
          if (onChatReset) onChatReset();
          setActiveTab('chat');
        }}
        className={`flex flex-col items-center gap-1 px-6 py-2.5 rounded-2xl transition-all cursor-pointer ${
          activeTab === 'chat' 
            ? 'bg-green-600 text-white shadow-lg scale-110' 
            : 'text-stone-400 hover:text-white'
        }`}
        id="nav-btn-ai-chat"
      >
        <div className="relative">
          <SparklesIcon className="w-5.5 h-5.5" />
          {activeTab === 'chat' && (
            <motion.div 
              layoutId="nav-dot" 
              className="absolute -top-1 -right-1 w-1.5 h-1.5 bg-white rounded-full" 
            />
          )}
        </div>
        <span className="text-[10px] sm:text-[11px] font-black uppercase tracking-wider">ai chat</span>
      </button>

      {/* 2. mandi rate button */}
      <button 
        onClick={() => setActiveTab('mandi')}
        className={`flex flex-col items-center gap-1 px-6 py-2.5 rounded-2xl transition-all cursor-pointer ${
          activeTab === 'mandi' 
            ? 'bg-green-600 text-white shadow-lg scale-110' 
            : 'text-stone-400 hover:text-white'
        }`}
        id="nav-btn-mandi-rate"
      >
        <div className="relative">
          <ChartBarIcon className="w-5.5 h-5.5" />
          {activeTab === 'mandi' && (
            <motion.div 
              layoutId="nav-dot" 
              className="absolute -top-1 -right-1 w-1.5 h-1.5 bg-white rounded-full" 
            />
          )}
        </div>
        <span className="text-[10px] sm:text-[11px] font-black uppercase tracking-wider">mandi rate</span>
      </button>

      {/* 3. govt scheme button */}
      <button 
        onClick={() => setActiveTab('schemes')}
        className={`flex flex-col items-center gap-1 px-6 py-2.5 rounded-2xl transition-all cursor-pointer ${
          activeTab === 'schemes' 
            ? 'bg-green-600 text-white shadow-lg scale-110' 
            : 'text-stone-400 hover:text-white'
        }`}
        id="nav-btn-govt-scheme"
      >
        <div className="relative">
          <DocumentCheckIcon className="w-5.5 h-5.5" />
          {activeTab === 'schemes' && (
            <motion.div 
              layoutId="nav-dot" 
              className="absolute -top-1 -right-1 w-1.5 h-1.5 bg-white rounded-full" 
            />
          )}
        </div>
        <span className="text-[10px] sm:text-[11px] font-black uppercase tracking-wider">govt scheme</span>
      </button>
    </div>
  );
};
