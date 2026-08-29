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
    <div className="fixed bottom-14 sm:bottom-0 left-0 right-0 p-3 bg-stone-50/90 dark:bg-stone-900/90 backdrop-blur-md border-t border-stone-200 dark:border-stone-800 z-40">
      <form onSubmit={handleSubmit} className="max-w-4xl mx-auto flex items-center gap-2">
        
        {/* Camera / Photo Upload Button (Minimum 48x48px Touch Target) */}
        <label className="w-12 h-12 flex items-center justify-center bg-white dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded-2xl cursor-pointer hover:bg-stone-100 dark:hover:bg-stone-750 active:scale-95 transition-all shadow-sm shrink-0">
          <PhotoIcon className="w-6 h-6 text-stone-600 dark:text-stone-300" />
          <input 
            type="file" 
            accept="image/*" 
            className="hidden" 
            onChange={(e) => e.target.files?.[0] && setSelectedImage(e.target.files[0])}
          />
        </label>

        {/* Voice Assistant Trigger Button */}
        <button
          type="button"
          onClick={onToggleVoice}
          className={`w-12 h-12 flex items-center justify-center rounded-2xl active:scale-95 transition-all shadow-sm shrink-0 cursor-pointer ${
            isListening 
              ? 'bg-red-600 text-white animate-pulse ring-4 ring-red-200' 
              : 'bg-white dark:bg-stone-800 border border-stone-300 dark:border-stone-700 text-stone-600 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-750'
          }`}
        >
          <MicrophoneIcon className="w-6 h-6" />
        </button>

        {/* Text Input Container */}
        <div className="flex-1 relative">
          <input
            type="text"
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={
              placeholder || (selectedImage 
                ? "Image attached. Add a question..." 
                : "Ask Krutha Guru (e.g. Arecanut pest control)...")
            }
            className="w-full h-12 pl-4 pr-24 bg-white dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded-2xl text-sm text-stone-900 dark:text-white placeholder-stone-400 focus:outline-none focus:ring-2 focus:ring-green-600 shadow-sm"
          />
          {selectedImage && (
            <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[10px] bg-green-100 dark:bg-green-950 text-green-800 dark:text-green-300 border border-green-200 dark:border-green-800 font-bold px-2 py-0.5 rounded-full flex items-center gap-1">
              Photo Attached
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

        {/* Primary Submit Button */}
        <button
          type="submit"
          disabled={!text.trim() && !selectedImage}
          className="w-12 h-12 flex items-center justify-center bg-green-700 hover:bg-green-800 disabled:bg-stone-300 dark:disabled:bg-stone-700 text-white rounded-2xl active:scale-95 transition-all shadow-md shrink-0 cursor-pointer disabled:cursor-not-allowed"
        >
          <PaperAirplaneIcon className="w-5 h-5 -rotate-45" />
        </button>
      </form>
    </div>
  );
};

export default ChatInput;
