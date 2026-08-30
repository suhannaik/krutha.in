import React from 'react';
import { 
  ChatBubbleLeftRightIcon, 
  ChartBarIcon, 
  DocumentTextIcon, 
  WrenchScrewdriverIcon 
} from '@heroicons/react/24/outline';

export interface NavigationProps {
  activeTab: 'chat' | 'mandi' | 'soil' | 'tools' | 'schemes';
  setActiveTab: (tab: 'chat' | 'mandi' | 'soil' | 'tools' | 'schemes') => void;
}

export const Navigation: React.FC<NavigationProps> = ({ activeTab, setActiveTab }) => {
  const tabs = [
    { id: 'chat' as const, label: 'Guru Chat', icon: ChatBubbleLeftRightIcon },
    { id: 'mandi' as const, label: 'Mandi Rates', icon: ChartBarIcon },
    { id: 'soil' as const, label: 'Soil Health', icon: DocumentTextIcon },
    { id: 'tools' as const, label: 'Farm Tools', icon: WrenchScrewdriverIcon },
  ];

  return (
    /* 
      FIX EXPLANATION:
      - Fixed to bottom on mobile (`h-[56px]`).
      - Hidden on desktop screens (`md:hidden`) since desktop uses top header navigation tabs.
    */
    <nav className="fixed bottom-0 left-0 right-0 z-50 h-[56px] bg-white/95 dark:bg-stone-900/95 backdrop-blur-md border-t border-stone-200 dark:border-stone-800 px-2 py-1 md:hidden">
      <div className="flex justify-around items-center h-full max-w-md mx-auto">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id || (tab.id === 'tools' && activeTab === 'schemes');
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`flex flex-col items-center justify-center gap-0.5 w-full h-full rounded-lg transition-all cursor-pointer ${
                isActive 
                  ? 'text-green-700 dark:text-green-400 font-extrabold' 
                  : 'text-stone-400 dark:text-stone-500 hover:text-stone-700 dark:hover:text-stone-300 font-medium'
              }`}
            >
              <Icon className={`w-5 h-5 ${isActive ? 'stroke-[2.5]' : 'stroke-2'}`} />
              <span className="text-[9px] uppercase tracking-wider">{tab.label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
};

export default Navigation;

