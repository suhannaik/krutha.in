import React from 'react';
import { motion } from 'motion/react';
import { 
  ChatBubbleLeftRightIcon, 
  ChartBarIcon, 
  DocumentTextIcon, 
  WrenchScrewdriverIcon 
} from '@heroicons/react/24/outline';

interface BottomNavigationProps {
  activeTab: 'chat' | 'mandi' | 'soil' | 'tools' | 'schemes';
  setActiveTab: (tab: any) => void;
  onChatReset?: () => void;
}

export const BottomNavigation: React.FC<BottomNavigationProps> = ({ 
  activeTab, 
  setActiveTab,
  onChatReset 
}) => {
  return (
    <div className="max-w-md mx-auto bg-stone-900/95 backdrop-blur-md p-1.5 sm:p-2 rounded-[28px] sm:rounded-[32px] border border-white/10 flex items-center justify-around shadow-2xl select-none">
      {/* 1. Guru Chat */}
      <button 
        onClick={() => {
          if (onChatReset) onChatReset();
          setActiveTab('chat');
        }}
        className={`flex flex-col items-center gap-1 px-4 py-2 rounded-2xl transition-all cursor-pointer ${
          activeTab === 'chat' 
            ? 'bg-green-600 text-white shadow-lg scale-105' 
            : 'text-stone-400 hover:text-white'
        }`}
        id="nav-btn-guru-chat"
      >
        <div className="relative">
          <ChatBubbleLeftRightIcon className="w-5.5 h-5.5" />
          {activeTab === 'chat' && (
            <motion.div 
              layoutId="nav-dot" 
              className="absolute -top-1 -right-1 w-1.5 h-1.5 bg-white rounded-full" 
            />
          )}
        </div>
        <span className="text-[9px] sm:text-[10px] font-black uppercase tracking-wider">Guru Chat</span>
      </button>

      {/* 2. Mandi Rates */}
      <button 
        onClick={() => setActiveTab('mandi')}
        className={`flex flex-col items-center gap-1 px-4 py-2 rounded-2xl transition-all cursor-pointer ${
          activeTab === 'mandi' 
            ? 'bg-green-600 text-white shadow-lg scale-105' 
            : 'text-stone-400 hover:text-white'
        }`}
        id="nav-btn-mandi-rates"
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
        <span className="text-[9px] sm:text-[10px] font-black uppercase tracking-wider">Mandi</span>
      </button>

      {/* 3. Soil Health */}
      <button 
        onClick={() => setActiveTab('soil')}
        className={`flex flex-col items-center gap-1 px-4 py-2 rounded-2xl transition-all cursor-pointer ${
          activeTab === 'soil' 
            ? 'bg-green-600 text-white shadow-lg scale-105' 
            : 'text-stone-400 hover:text-white'
        }`}
        id="nav-btn-soil-health"
      >
        <div className="relative">
          <DocumentTextIcon className="w-5.5 h-5.5" />
          {activeTab === 'soil' && (
            <motion.div 
              layoutId="nav-dot" 
              className="absolute -top-1 -right-1 w-1.5 h-1.5 bg-white rounded-full" 
            />
          )}
        </div>
        <span className="text-[9px] sm:text-[10px] font-black uppercase tracking-wider">Soil</span>
      </button>

      {/* 4. Farm Tools */}
      <button 
        onClick={() => setActiveTab('tools')}
        className={`flex flex-col items-center gap-1 px-4 py-2 rounded-2xl transition-all cursor-pointer ${
          activeTab === 'tools' || activeTab === 'schemes'
            ? 'bg-green-600 text-white shadow-lg scale-105' 
            : 'text-stone-400 hover:text-white'
        }`}
        id="nav-btn-farm-tools"
      >
        <div className="relative">
          <WrenchScrewdriverIcon className="w-5.5 h-5.5" />
          {(activeTab === 'tools' || activeTab === 'schemes') && (
            <motion.div 
              layoutId="nav-dot" 
              className="absolute -top-1 -right-1 w-1.5 h-1.5 bg-white rounded-full" 
            />
          )}
        </div>
        <span className="text-[9px] sm:text-[10px] font-black uppercase tracking-wider">Tools</span>
      </button>
    </div>
  );
};

