import React from 'react';
import { motion } from 'motion/react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { ChatMessage } from '../types';
import { 
  SpeakerWaveIcon, 
  VideoCameraIcon, 
  CheckBadgeIcon, 
  SparklesIcon 
} from '@heroicons/react/24/solid';

interface ChatBubbleProps {
  message: ChatMessage;
  isKannada?: boolean;
  onSpeak?: (text: string) => void;
  onMoreInfo?: (prompt: string) => void;
  onCheckNearbyPrice?: (fertilizerName: string) => void;
  getYouTubeEmbedUrl?: (url: string) => string | null;
}

class MarkdownErrorBoundary extends React.Component<{ children: React.ReactNode; fallbackText: string }, { hasError: boolean }> {
  state = { hasError: false };
  static getDerivedStateFromError(_error: any) {
    return { hasError: true };
  }
  componentDidCatch(error: any, errorInfo: any) {
    console.warn('[MarkdownErrorBoundary] ReactMarkdown render failed, falling back to plain text:', error, errorInfo);
  }
  render() {
    if (this.state.hasError) {
      return <div className="whitespace-pre-wrap">{this.props.fallbackText}</div>;
    }
    return this.props.children;
  }
}

export const ChatBubble = React.memo(function ChatBubble({
  message,
  isKannada = false,
  onSpeak,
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
        className={`max-w-[90%] md:max-w-[75%] rounded-[24px] sm:rounded-[32px] p-4 sm:p-6 shadow-md relative ${
          isUser 
          ? 'bg-green-700 text-white shadow-green-900/10' 
          : 'bg-white dark:bg-stone-900 text-stone-900 dark:text-stone-100 border border-stone-200/80 dark:border-stone-800 shadow-stone-200/50 dark:shadow-none'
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

        {/* Message Content: Formatted with ReactMarkdown with safe fallback */}
        {isUser ? (
          <div className="whitespace-pre-wrap leading-relaxed font-medium text-sm sm:text-base">
            {message.text || ''}
          </div>
        ) : (
          <div className="markdown-content text-sm sm:text-base leading-relaxed text-stone-900 dark:text-stone-100 space-y-2.5 font-medium">
            <MarkdownErrorBoundary fallbackText={message.text || ''}>
              <ReactMarkdown 
                remarkPlugins={[remarkGfm]}
                components={{
                  h1: ({node, ...props}) => <h1 className="text-lg sm:text-xl font-black text-stone-900 dark:text-white mt-3 mb-1.5 tracking-tight" {...props} />,
                  h2: ({node, ...props}) => <h2 className="text-base sm:text-lg font-black text-stone-900 dark:text-white mt-3 mb-1 tracking-tight" {...props} />,
                  h3: ({node, ...props}) => <h3 className="text-sm sm:text-base font-black text-stone-900 dark:text-white mt-2.5 mb-1" {...props} />,
                  p: ({node, ...props}) => <p className="leading-relaxed my-1" {...props} />,
                  ul: ({node, ...props}) => <ul className="list-disc pl-5 my-1.5 space-y-1" {...props} />,
                  ol: ({node, ...props}) => <ol className="list-decimal pl-5 my-1.5 space-y-1" {...props} />,
                  li: ({node, ...props}) => <li className="leading-relaxed" {...props} />,
                  strong: ({node, ...props}) => <strong className="font-extrabold text-stone-900 dark:text-white" {...props} />,
                  hr: ({node, ...props}) => <hr className="my-3 border-stone-200 dark:border-stone-800" {...props} />,
                  blockquote: ({node, ...props}) => <blockquote className="pl-3 border-l-4 border-green-600 my-2 italic bg-green-50/50 dark:bg-green-950/20 p-2 rounded-r-lg" {...props} />
                }}
              >
                {message.text || ''}
              </ReactMarkdown>
            </MarkdownErrorBoundary>
          </div>
        )}

        {!isUser && (
          <div className="mt-4 flex flex-wrap gap-2 pt-3 border-t border-stone-100 dark:border-stone-800">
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
                className="min-h-[44px] px-3 py-2.5 sm:py-3 bg-emerald-50 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-200 rounded-xl sm:rounded-2xl hover:bg-emerald-100 dark:hover:bg-emerald-900/60 transition-all flex items-center gap-2 text-xs font-black uppercase tracking-wider border border-emerald-200 dark:border-emerald-800 cursor-pointer shadow-xs active:scale-95 active:bg-emerald-200 dark:active:bg-emerald-800/80"
              >
                <span>{isKannada ? `🛒 ಹತ್ತಿರದ ಡೀಲರ್ ದರ ಪರಿಶೀಲಿಸಿ (${suggestedFertilizer})` : `🛒 Check Nearby Dealer Rates (${suggestedFertilizer})`}</span>
              </button>
            )}

            {onSpeak && (
              <button 
                id={`btn-voice-${message.id}`}
                onClick={() => onSpeak(message.text)}
                className="min-h-[44px] px-3 py-2.5 sm:py-3 bg-green-50 text-green-700 dark:bg-green-950/40 dark:text-green-300 rounded-xl sm:rounded-2xl hover:bg-green-100 dark:hover:bg-green-950/60 transition-all flex items-center gap-2 text-[10px] sm:text-xs font-black uppercase tracking-wider border border-green-100 dark:border-green-900/40 cursor-pointer shadow-xs active:scale-95 active:bg-green-200 dark:active:bg-green-800/80"
              >
                <SpeakerWaveIcon className="w-4 h-4 sm:w-5 sm:h-5" /> {isKannada ? 'ಮತ್ತೊಮ್ಮೆ ಧ್ವನಿ ಕೇಳಿ' : 'Repeat Voice'}
              </button>
            )}

            {message.pdfUrl && (
              <button 
                id={`btn-pdf-${message.id}`}
                onClick={() => window.open(`https://www.google.com/search?q=${encodeURIComponent(message.pdfUrl! + ' agricultural guide pdf')}`, '_blank')}
                className="min-h-[44px] px-3 py-2.5 sm:py-3 bg-blue-50 text-blue-700 dark:bg-blue-950/40 dark:text-blue-300 rounded-xl sm:rounded-2xl hover:bg-blue-100 dark:hover:bg-blue-950/60 transition-all flex items-center gap-2 text-[10px] sm:text-xs font-black uppercase tracking-wider border border-blue-100 dark:border-blue-900/40 cursor-pointer shadow-xs active:scale-95 active:bg-blue-200 dark:active:bg-blue-800/80"
              >
                <CheckBadgeIcon className="w-4 h-4 sm:w-5 sm:h-5" /> {isKannada ? `📄 PDF ಮಾರ್ಗದರ್ಶಿ: ${message.pdfUrl}` : `📄 PDF Guide: ${message.pdfUrl}`}
              </button>
            )}

            {message.moreInfo && onMoreInfo && (
              <button 
                id={`btn-more-info-${message.id}`}
                onClick={() => onMoreInfo(`More information about ${message.moreInfo}`)}
                className="min-h-[44px] px-3 py-2.5 sm:py-3 bg-orange-50 text-orange-700 dark:bg-orange-950/40 dark:text-orange-300 rounded-xl sm:rounded-2xl hover:bg-orange-100 dark:hover:bg-orange-950/60 transition-all flex items-center gap-2 text-[10px] sm:text-xs font-black uppercase tracking-wider border border-orange-100 dark:border-orange-900/40 cursor-pointer shadow-xs active:scale-95 active:bg-orange-200 dark:active:bg-orange-800/80"
              >
                <SparklesIcon className="w-4 h-4 sm:w-5 sm:h-5" /> {isKannada ? 'ℹ️ ಹೆಚ್ಚಿನ ಮಾಹಿತಿ' : 'ℹ️ More Info'}
              </button>
            )}
          </div>
        )}

        {message.videoUrl && (
          <div className="mt-4 space-y-2">
            <div className="flex items-center gap-2 text-red-600 font-bold text-xs uppercase tracking-wider">
              <VideoCameraIcon className="w-4 h-4" /> Video Guide
            </div>
            {getYouTubeEmbedUrl && getYouTubeEmbedUrl(message.videoUrl) ? (
              <div className="aspect-video rounded-xl sm:rounded-2xl overflow-hidden shadow-lg ring-1 ring-black/5">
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
              <a href={message.videoUrl} target="_blank" rel="noopener noreferrer" className="block p-3 bg-red-50 text-red-700 rounded-xl border border-red-100 font-bold text-xs hover:bg-red-100 transition-colors">
                Watch Helpful Video on YouTube →
              </a>
            )}
          </div>
        )}
        
        {message.sources && message.sources.length > 0 && (
          <div className="mt-4 pt-3 border-t border-stone-100 dark:border-stone-800">
            <p className="text-[10px] font-black text-stone-400 mb-2 uppercase tracking-widest">Official Sources</p>
            <div className="flex flex-wrap gap-1.5">
              {message.sources.map((s, idx) => (
                <a 
                  key={idx} 
                  href={s.uri} 
                  target="_blank" 
                  rel="noopener noreferrer"
                  className="text-xs px-2.5 py-1 bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-lg text-green-700 dark:text-green-400 font-bold hover:bg-green-50 dark:hover:bg-stone-700 transition-all truncate max-w-[180px]"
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
export default ChatBubble;
