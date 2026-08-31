import React from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';

export interface Message {
  id: string;
  sender?: 'user' | 'guru' | string;
  role?: 'user' | 'model';
  text: string;
  suggestedFertilizer?: string;
}

export interface ChatStreamProps {
  messages: Message[];
  onCheckNearbyPrice: (fertilizerName: string) => void;
}

export const ChatStream: React.FC<ChatStreamProps> = ({ messages, onCheckNearbyPrice }) => {
  return (
    <div className="space-y-4">
      {messages.map((msg) => {
        const isUser = msg.sender === 'user' || msg.role === 'user';
        const isGuru = msg.sender === 'guru' || msg.role === 'model' || !isUser;
        const hasPriceCta = isGuru && (
          msg.text.includes('💡 Would you like to check current market rates') ||
          msg.text.includes('Would you like to check') ||
          msg.text.includes('market rates for') ||
          msg.text.includes('ಮಾರುಕಟ್ಟೆ ದರ')
        );

        // Extract suggested fertilizer if enclosed in brackets [Fertilizer Name]
        const fertilizerMatch = msg.text.match(/\[([^\]]+(?:Fertilizer|Pesticide|Urea|DAP|MOP|NPK|Potash|Sulphate|Zinc|Copper|Bordeaux|Neem)[^\]]*)\]/i) ||
                                msg.text.match(/rates for ([^?💡\n]+) at authorized/i);
        const extractedFertilizer = fertilizerMatch ? fertilizerMatch[1].trim() : msg.suggestedFertilizer;

        return (
          <div
            key={msg.id}
            id={`chat-stream-msg-${msg.id}`}
            className={`p-4 sm:p-5 rounded-2xl max-w-[92%] sm:max-w-[80%] ${
              isUser
                ? 'ml-auto bg-green-700 text-white rounded-br-none'
                : 'bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 text-stone-900 dark:text-stone-100 rounded-bl-none shadow-sm'
            }`}
          >
            {/* Main Message Text */}
            {isUser ? (
              <p className="text-sm whitespace-pre-line leading-relaxed font-medium">{msg.text}</p>
            ) : (
              <div className="text-sm leading-relaxed text-stone-800 dark:text-stone-100 space-y-2 font-medium">
                <ReactMarkdown 
                  remarkPlugins={[remarkGfm]}
                  components={{
                    h1: ({node, ...props}) => <h1 className="text-base font-black text-stone-900 dark:text-white mt-2 mb-1" {...props} />,
                    h2: ({node, ...props}) => <h2 className="text-sm font-black text-stone-900 dark:text-white mt-2 mb-1" {...props} />,
                    h3: ({node, ...props}) => <h3 className="text-sm font-bold text-stone-900 dark:text-white mt-1.5 mb-0.5" {...props} />,
                    p: ({node, ...props}) => <p className="leading-relaxed my-1" {...props} />,
                    ul: ({node, ...props}) => <ul className="list-disc pl-5 my-1 space-y-0.5" {...props} />,
                    ol: ({node, ...props}) => <ol className="list-decimal pl-5 my-1 space-y-0.5" {...props} />,
                    li: ({node, ...props}) => <li className="leading-relaxed" {...props} />,
                    strong: ({node, ...props}) => <strong className="font-extrabold text-stone-900 dark:text-white" {...props} />,
                    hr: ({node, ...props}) => <hr className="my-2.5 border-stone-200 dark:border-stone-800" {...props} />
                  }}
                >
                  {msg.text}
                </ReactMarkdown>
              </div>
            )}

            {/* 1-Tap Dynamic "Check Nearby Prices" Button */}
            {hasPriceCta && (
              <div className="mt-3 pt-3 border-t border-stone-100 dark:border-stone-800 flex items-center justify-between flex-wrap gap-2">
                <span className="text-[11px] text-stone-500 dark:text-stone-400 font-medium">Quick Mandi Action:</span>
                <button
                  type="button"
                  id={`cta-dealer-rate-${msg.id}`}
                  onClick={() => onCheckNearbyPrice(extractedFertilizer || "Recommended Fertilizer")}
                  className="px-3 py-1.5 bg-green-50 dark:bg-green-950/60 hover:bg-green-100 dark:hover:bg-green-900/60 text-green-800 dark:text-green-300 text-xs font-bold rounded-xl border border-green-200 dark:border-green-800 transition-all flex items-center gap-1.5 active:scale-95 cursor-pointer shadow-xs"
                >
                  <span>🛒 Check Nearby Dealer Rates</span>
                </button>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
};
export default ChatStream;
