
import React from 'react';
import { INDIAN_LANGUAGES } from '../constants';
import { FarmerProfile } from '../types';

interface OnboardingProps {
  onComplete: (profile: FarmerProfile) => void;
}

const Onboarding: React.FC<OnboardingProps> = ({ onComplete }) => {
  const handleLanguageSelect = (langName: string) => {
    onComplete({ language: langName });
  };

  return (
    <div className="max-w-xl mx-auto mt-12 p-8 bg-white rounded-3xl shadow-2xl border border-stone-100 relative overflow-hidden">
      <div className="absolute top-0 right-0 w-32 h-32 bg-green-50 rounded-full -mr-16 -mt-16 opacity-50" />
      
      <div className="mb-8 relative z-10 text-center">
        <h1 className="text-3xl font-bold text-stone-800 mb-2">Welcome to Krutha</h1>
        <p className="text-stone-500 italic">"Gyan se khet tak" — Your AI Agricultural Guru</p>
      </div>

      <div className="space-y-6 relative z-10">
        <div className="text-center">
          <label className="block text-sm font-semibold text-stone-600 mb-4 uppercase tracking-wider">Select Your Language / अपनी भाषा चुनें</label>
          <div className="grid grid-cols-2 gap-3">
            {INDIAN_LANGUAGES.map(lang => (
              <button
                key={lang.name}
                onClick={() => handleLanguageSelect(lang.name)}
                className="p-5 rounded-2xl border border-stone-200 text-left transition-all hover:border-green-600 hover:bg-green-50 hover:shadow-md group active:scale-95"
              >
                <div className="font-bold text-stone-800 group-hover:text-green-800">{lang.name}</div>
                <div className="text-sm text-stone-400">{lang.native}</div>
              </button>
            ))}
          </div>
        </div>
      </div>
      
      <div className="mt-8 text-center text-xs text-stone-400">
        Providing expert advice for Bharat's farmers.
      </div>
    </div>
  );
};

export default Onboarding;
