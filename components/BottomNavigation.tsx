import React from 'react';
import { motion } from 'motion/react';
import { 
  ChatBubbleLeftRightIcon, 
  ChartBarIcon, 
  DocumentTextIcon, 
  WrenchScrewdriverIcon,
  HomeModernIcon
} from '@heroicons/react/24/outline';

interface BottomNavigationProps {
  activeTab: 'chat' | 'mandi' | 'soil' | 'tools' | 'schemes' | 'farm';
  setActiveTab: (tab: any) => void;
  onChatReset?: () => void;
  isKannada?: boolean;
}

export const BottomNavigation: React.FC<BottomNavigationProps> = ({ 
  activeTab, 
  setActiveTab,
  onChatReset,
  isKannada
}) => {
  // Resolve canonical language state from prop or existing cached profile
  let activeKannada = isKannada;
  if (activeKannada === undefined && typeof window !== 'undefined') {
    try {
      const cached = localStorage.getItem('krutha_cached_profile');
      if (cached) {
        const parsed = JSON.parse(cached);
        if (parsed?.language === 'Kannada' || parsed?.language === 'kn') {
          activeKannada = true;
        }
      }
    } catch (e) {
      // ignore
    }
  }
  const isKn = !!activeKannada;

  return (
    <div className="max-w-md mx-auto bg-stone-900/95 backdrop-blur-md p-1.5 sm:p-2 rounded-[28px] sm:rounded-[32px] border border-white/10 flex items-center justify-around shadow-2xl select-none">
      {/* 1. Guru Chat */}
      <button 
        onClick={() => {
          if (onChatReset) onChatReset();
          setActiveTab('chat');
        }}
        className={`flex flex-col items-center gap-1 px-2.5 sm:px-3 py-2 rounded-2xl transition-all cursor-pointer ${
          activeTab === 'chat' 
            ? 'bg-green-600 text-white shadow-lg scale-105' 
            : 'text-stone-400 hover:text-white'
        }`}
        id="nav-btn-guru-chat"
        aria-label={isKn ? 'ಗುರು ಚಾಟ್' : 'Guru Chat'}
      >
        <div className="relative">
          <ChatBubbleLeftRightIcon className="w-5 h-5" />
          {activeTab === 'chat' && (
            <motion.div 
              layoutId="nav-dot" 
              className="absolute -top-1 -right-1 w-1.5 h-1.5 bg-white rounded-full" 
            />
          )}
        </div>
        <span className="text-[9px] sm:text-[10px] font-black uppercase tracking-wider">
          {isKn ? 'ಗುರು ಚಾಟ್' : 'Guru Chat'}
        </span>
      </button>

      {/* 2. My Farm */}
      <button 
        onClick={() => setActiveTab('farm')}
        className={`flex flex-col items-center gap-1 px-2.5 sm:px-3 py-2 rounded-2xl transition-all cursor-pointer ${
          activeTab === 'farm' 
            ? 'bg-green-600 text-white shadow-lg scale-105' 
            : 'text-stone-400 hover:text-white'
        }`}
        id="nav-btn-my-farm"
        aria-label={isKn ? 'ನನ್ನ ಜಮೀನು' : 'My Farm'}
      >
        <div className="relative">
          <HomeModernIcon className="w-5 h-5" />
          {activeTab === 'farm' && (
            <motion.div 
              layoutId="nav-dot" 
              className="absolute -top-1 -right-1 w-1.5 h-1.5 bg-white rounded-full" 
            />
          )}
        </div>
        <span className="text-[9px] sm:text-[10px] font-black uppercase tracking-wider">
          {isKn ? 'ನನ್ನ ಜಮೀನು' : 'My Farm'}
        </span>
      </button>

      {/* 3. Mandi Rates */}
      <button 
        onClick={() => setActiveTab('mandi')}
        className={`flex flex-col items-center gap-1 px-2.5 sm:px-3 py-2 rounded-2xl transition-all cursor-pointer ${
          activeTab === 'mandi' 
            ? 'bg-green-600 text-white shadow-lg scale-105' 
            : 'text-stone-400 hover:text-white'
        }`}
        id="nav-btn-mandi-rates"
        aria-label={isKn ? 'ಮಾರುಕಟ್ಟೆ' : 'Mandi'}
      >
        <div className="relative">
          <ChartBarIcon className="w-5 h-5" />
          {activeTab === 'mandi' && (
            <motion.div 
              layoutId="nav-dot" 
              className="absolute -top-1 -right-1 w-1.5 h-1.5 bg-white rounded-full" 
            />
          )}
        </div>
        <span className="text-[9px] sm:text-[10px] font-black uppercase tracking-wider">
          {isKn ? 'ಮಾರುಕಟ್ಟೆ' : 'Mandi'}
        </span>
      </button>

      {/* 4. Soil Health */}
      <button 
        onClick={() => setActiveTab('soil')}
        className={`flex flex-col items-center gap-1 px-2.5 sm:px-3 py-2 rounded-2xl transition-all cursor-pointer ${
          activeTab === 'soil' 
            ? 'bg-green-600 text-white shadow-lg scale-105' 
            : 'text-stone-400 hover:text-white'
        }`}
        id="nav-btn-soil-health"
        aria-label={isKn ? 'ಮಣ್ಣು ಪರೀಕ್ಷೆ' : 'Soil'}
      >
        <div className="relative">
          <DocumentTextIcon className="w-5 h-5" />
          {activeTab === 'soil' && (
            <motion.div 
              layoutId="nav-dot" 
              className="absolute -top-1 -right-1 w-1.5 h-1.5 bg-white rounded-full" 
            />
          )}
        </div>
        <span className="text-[9px] sm:text-[10px] font-black uppercase tracking-wider">
          {isKn ? 'ಮಣ್ಣು ಪರೀಕ್ಷೆ' : 'Soil'}
        </span>
      </button>

      {/* 5. Farm Tools */}
      <button 
        onClick={() => setActiveTab('tools')}
        className={`flex flex-col items-center gap-1 px-2.5 sm:px-3 py-2 rounded-2xl transition-all cursor-pointer ${
          activeTab === 'tools' || activeTab === 'schemes'
            ? 'bg-green-600 text-white shadow-lg scale-105' 
            : 'text-stone-400 hover:text-white'
        }`}
        id="nav-btn-farm-tools"
        aria-label={isKn ? 'ಕೃಷಿ ಸಲಕರಣೆ' : 'Tools'}
      >
        <div className="relative">
          <WrenchScrewdriverIcon className="w-5 h-5" />
          {(activeTab === 'tools' || activeTab === 'schemes') && (
            <motion.div 
              layoutId="nav-dot" 
              className="absolute -top-1 -right-1 w-1.5 h-1.5 bg-white rounded-full" 
            />
          )}
        </div>
        <span className="text-[9px] sm:text-[10px] font-black uppercase tracking-wider">
          {isKn ? 'ಕೃಷಿ ಸಲಕರಣೆ' : 'Tools'}
        </span>
      </button>
    </div>
  );
};

