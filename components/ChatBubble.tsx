import React from 'react';
import { motion } from 'motion/react';
import { ChatMessage } from '../types';
import { 
  SpeakerWaveIcon, 
  VideoCameraIcon, 
  CheckBadgeIcon, 
  SparklesIcon 
} from '@heroicons/react/24/solid';

interface ChatBubbleProps {
  message: ChatMessage;
  onSpeak?: (text: string) => void;
  onVideoGen?: (prompt: string) => void;
  onMoreInfo?: (prompt: string) => void;
  onCheckNearbyPrice?: (fertilizerName: string) => void;
  getYouTubeEmbedUrl?: (url: string) => string | null;
}

export const ChatBubble = React.memo(function ChatBubble({
  message,
  onSpeak,
  onVideoGen,
  onMoreInfo,
  onCheckNearbyPrice,
  getYouTubeEmbedUrl
}: ChatBubbleProps) {
  const isUser = message.role === 'user';

  const hasPriceCta = !isUser && (
    message.text.includes('💡 Would you like to check current market rates') ||
    message.text.includes('Would you like to check') ||
    message.text.includes('market rates for') ||
    message.text.includes('ಮಾರುಕಟ್ಟೆ ದರ')
  );

  const fertilizerMatch = message.text.match(/\[([^\]]+(?:Fertilizer|Pesticide|Urea|DAP|MOP|NPK|Potash|Sulphate|Zinc|Copper|Bordeaux|Neem)[^\]]*)\]/i) ||
                          message.text.match(/rates for ([^?💡\n]+) at authorized/i);
  const suggestedFertilizer = fertilizerMatch ? fertilizerMatch[1].trim() : "Recommended Fertilizer";

  return (
    <motion.div 
      initial={{ opacity: 0, x: isUser ? 20 : -20, y: 10 }}
      animate={{ opacity: 1, x: 0, y: 0 }}
      className={`flex ${isUser ? 'justify-end' : 'justify-start'}`}
    >
      <div 
        id={`chat-bubble-${message.id}`}
        className={`max-w-[85%] md:max-w-[70%] rounded-[32px] p-6 shadow-xl relative card-3d ${
          isUser 
          ? 'bg-green-700 text-white shadow-green-900/10' 
          : 'bg-white dark:bg-stone-900 text-stone-850 dark:text-stone-100 border border-stone-100 dark:border-stone-800 shadow-stone-200/50 dark:shadow-none'
        }`}
      >
        {message.image && (
          <div className="rounded-2xl overflow-hidden mb-4 shadow-inner ring-4 ring-black/5">
            <img src={message.image} alt="Upload" className="w-full object-cover max-h-72" />
          </div>
        )}
        
        {(message.isOffline || message.status === 'local_only' || message.status === 'pending') && (
          <div className="mb-2.5 inline-flex items-center gap-1.5 px-2.5 py-1 bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20 rounded-xl text-[10px] font-black uppercase tracking-wider">
            <span>⚡ Offline Mode</span>
            {message.status === 'pending' && <span className="opacity-75">• Sync pending</span>}
          </div>
        )}

        <div className="whitespace-pre-wrap leading-relaxed font-medium chat-content text-sm">
          {message.text}
        </div>

        {!isUser && (
          <div className="mt-4 flex flex-wrap gap-2 pt-4 border-t border-stone-50 dark:border-stone-800">
            {hasPriceCta && (
              <button 
                id={`btn-dealer-rates-${message.id}`}
                onClick={() => {
                  if (onCheckNearbyPrice) {
                    onCheckNearbyPrice(suggestedFertilizer);
                  } else if (onMoreInfo) {
                    onMoreInfo(`Check local Mandi and fertilizer dealer rates for ${suggestedFertilizer}`);
                  }
                }}
                className="p-3 bg-emerald-50 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-200 rounded-2xl hover:bg-emerald-100 dark:hover:bg-emerald-900/60 transition-all flex items-center gap-2 text-xs font-black uppercase tracking-wider border border-emerald-200 dark:border-emerald-800 cursor-pointer shadow-xs active:scale-95"
              >
                <span>🛒 Check Nearby Dealer Rates ({suggestedFertilizer})</span>
              </button>
            )}

            {onSpeak && (
              <button 
                id={`btn-voice-${message.id}`}
                onClick={() => onSpeak(message.text)}
                className="p-3 bg-green-50 text-green-700 dark:bg-green-950/40 dark:text-green-300 rounded-2xl hover:bg-green-100 dark:hover:bg-green-950/60 transition-all flex items-center gap-2 text-[10px] font-black uppercase tracking-widest border border-green-100 dark:border-green-900/40 cursor-pointer"
              >
                <SpeakerWaveIcon className="w-5 h-5" /> Repete Voice Help
              </button>
            )}

            {message.pdfUrl && (
              <button 
                id={`btn-pdf-${message.id}`}
                onClick={() => window.open(`https://www.google.com/search?q=${encodeURIComponent(message.pdfUrl! + ' agricultural guide pdf')}`, '_blank')}
                className="p-3 bg-blue-50 text-blue-700 dark:bg-blue-950/40 dark:text-blue-300 rounded-2xl hover:bg-blue-100 dark:hover:bg-blue-950/60 transition-all flex items-center gap-2 text-[10px] font-black uppercase tracking-widest border border-blue-100 dark:border-blue-900/40 cursor-pointer"
              >
                <CheckBadgeIcon className="w-5 h-5" /> 📄 PDF Guide: {message.pdfUrl}
              </button>
            )}

            {message.videoPrompt && onVideoGen && (
              <button 
                id={`btn-video-gen-${message.id}`}
                onClick={() => onVideoGen(message.videoPrompt!)}
                className="p-3 bg-red-50 text-red-700 dark:bg-red-950/40 dark:text-red-300 rounded-2xl hover:bg-red-100 dark:hover:bg-red-950/60 transition-all flex items-center gap-2 text-[10px] font-black uppercase tracking-widest border border-red-100 dark:border-red-900/40 cursor-pointer"
              >
                <VideoCameraIcon className="w-5 h-5" /> 🎥 Generate Video Guide
              </button>
            )}

            {message.moreInfo && onMoreInfo && (
              <button 
                id={`btn-more-info-${message.id}`}
                onClick={() => onMoreInfo(`More information about ${message.moreInfo}`)}
                className="p-3 bg-orange-50 text-orange-700 dark:bg-orange-950/40 dark:text-orange-300 rounded-2xl hover:bg-orange-100 dark:hover:bg-orange-950/60 transition-all flex items-center gap-2 text-[10px] font-black uppercase tracking-widest border border-orange-100 dark:border-orange-900/40 cursor-pointer"
              >
                <SparklesIcon className="w-5 h-5" /> ℹ️ More info: {message.moreInfo}
              </button>
            )}
          </div>
        )}

        {message.videoUrl && (
          <div className="mt-6 space-y-3">
            <div className="flex items-center gap-2 text-red-600 font-bold text-sm uppercase tracking-wider">
              <VideoCameraIcon className="w-5 h-5" /> Video Guide
            </div>
            {getYouTubeEmbedUrl && getYouTubeEmbedUrl(message.videoUrl) ? (
              <div className="aspect-video rounded-2xl overflow-hidden shadow-2xl ring-1 ring-black/5">
                <iframe
                  width="100%"
                  height="100%"
                  src={getYouTubeEmbedUrl(message.videoUrl)!}
                  title="YouTube video player"
                  frameBorder="0"
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                ></iframe>
              </div>
            ) : (
              <a href={message.videoUrl} target="_blank" rel="noopener noreferrer" className="block p-4 bg-red-50 text-red-700 rounded-2xl border-2 border-red-100 font-bold hover:bg-red-100 transition-colors">
                Watch Helpful Video on YouTube →
              </a>
            )}
          </div>
        )}
        
        {message.sources && message.sources.length > 0 && (
          <div className="mt-6 pt-4 border-t border-stone-50">
            <p className="text-[10px] font-black text-stone-400 mb-3 uppercase tracking-widest">Official Sources</p>
            <div className="flex flex-wrap gap-2">
              {message.sources.map((s, idx) => (
                <a 
                  key={idx} 
                  href={s.uri} 
                  target="_blank" 
                  rel="noopener noreferrer"
                  className="text-xs px-3 py-1.5 bg-stone-50 border border-stone-100 rounded-xl text-green-700 font-bold hover:bg-green-50 transition-all truncate max-w-[200px]"
                >
                  {s.title}
                </a>
              ))}
            </div>
          </div>
        )}
      </div>
    </motion.div>
  );
});
