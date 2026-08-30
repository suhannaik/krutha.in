import React, { useState } from 'react';
import { MicrophoneIcon, PhotoIcon, PaperAirplaneIcon } from '@heroicons/react/24/solid';

export interface ChatInputProps {
  onSendMessage: (text: string, image?: File) => void;
  isListening: boolean;
  onToggleVoice: () => void;
  placeholder?: string;
}

export const ChatInput: React.FC<ChatInputProps> = ({ 
  onSendMessage, 
  isListening, 
  onToggleVoice,
  placeholder 
}) => {
  const [text, setText] = useState('');
  const [selectedImage, setSelectedImage] = useState<File | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!text.trim() && !selectedImage) return;
    onSendMessage(text, selectedImage || undefined);
    setText('');
    setSelectedImage(null);
  };

  return (
    /* 
      RESPONSIVE DOCK:
      - Mobile (default): Fixed above bottom nav bar (`bottom-[56px]`), using `pb-[calc(0.5rem+env(safe-area-inset-bottom))]`.
      - Desktop/Tablet (`md:`): Bottom nav is hidden in desktop header, so dock grounds cleanly to `md:bottom-0`.
      - Container uses max-width and responsive horizontal padding so it doesn't stretch awkwardly on wide viewports.
    */
    <div className="fixed bottom-[56px] md:bottom-0 left-0 right-0 z-40 bg-stone-50/95 dark:bg-stone-900/95 backdrop-blur-md border-t border-stone-200 dark:border-stone-800 p-2 sm:p-3 pb-[calc(0.5rem+env(safe-area-inset-bottom))]">
      <form onSubmit={handleSubmit} className="max-w-4xl mx-auto flex items-center gap-1.5 sm:gap-2">
        
        {/* Photo Upload Button - Scaled touch target */}
        <label className="w-10 h-10 sm:w-12 sm:h-12 flex items-center justify-center bg-white dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded-xl sm:rounded-2xl cursor-pointer hover:bg-stone-100 dark:hover:bg-stone-750 active:scale-95 transition-all shadow-sm shrink-0">
          <PhotoIcon className="w-5 h-5 sm:w-6 sm:h-6 text-stone-600 dark:text-stone-300" />
          <input 
            type="file" 
            accept="image/*" 
            className="hidden" 
            onChange={(e) => e.target.files?.[0] && setSelectedImage(e.target.files[0])}
          />
        </label>

        {/* Voice Assistant Trigger */}
        <button
          type="button"
          onClick={onToggleVoice}
          className={`w-10 h-10 sm:w-12 sm:h-12 flex items-center justify-center rounded-xl sm:rounded-2xl active:scale-95 transition-all shadow-sm shrink-0 cursor-pointer ${
            isListening 
              ? 'bg-red-600 text-white animate-pulse ring-4 ring-red-200' 
              : 'bg-white dark:bg-stone-800 border border-stone-300 dark:border-stone-700 text-stone-600 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-750'
          }`}
        >
          <MicrophoneIcon className="w-5 h-5 sm:w-6 sm:h-6" />
        </button>

        {/* Dynamic Text Input Field */}
        <div className="flex-1 relative min-w-0">
          <input
            type="text"
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={
              placeholder || (selectedImage 
                ? "Image added..." 
                : "Ask Krutha Guru (e.g. Arecanut pest control)...")
            }
            className="w-full h-10 sm:h-12 pl-3 pr-16 sm:pl-4 sm:pr-24 bg-white dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded-xl sm:rounded-2xl text-xs sm:text-sm text-stone-900 dark:text-white placeholder-stone-400 focus:outline-none focus:ring-2 focus:ring-green-600 shadow-sm truncate"
          />
          {selectedImage && (
            <span className="absolute right-2 top-1/2 -translate-y-1/2 text-[9px] sm:text-[10px] bg-green-100 dark:bg-green-950 text-green-800 dark:text-green-300 border border-green-200 dark:border-green-800 font-bold px-1.5 py-0.5 rounded-full truncate max-w-[70px] sm:max-w-none flex items-center gap-1">
              Photo
              <button 
                type="button"
                onClick={(e) => { e.stopPropagation(); setSelectedImage(null); }}
                className="hover:text-red-500 ml-0.5"
              >
                ×
              </button>
            </span>
          )}
        </div>

        {/* Submit Button */}
        <button
          type="submit"
          disabled={!text.trim() && !selectedImage}
          className="w-10 h-10 sm:w-12 sm:h-12 flex items-center justify-center bg-green-700 hover:bg-green-800 disabled:bg-stone-300 dark:disabled:bg-stone-700 text-white rounded-xl sm:rounded-2xl active:scale-95 transition-all shadow-md shrink-0 cursor-pointer disabled:cursor-not-allowed"
        >
          <PaperAirplaneIcon className="w-4 h-4 sm:w-5 sm:h-5 -rotate-45" />
        </button>
      </form>
    </div>
  );
};

export default ChatInput;

