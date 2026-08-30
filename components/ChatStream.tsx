import React from 'react';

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
            className={`p-4 rounded-2xl max-w-[90%] sm:max-w-[80%] ${
              isUser
                ? 'ml-auto bg-green-700 text-white rounded-br-none'
                : 'bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 text-stone-900 dark:text-stone-100 rounded-bl-none shadow-sm'
            }`}
          >
            {/* Main Message Text */}
            <p className="text-sm whitespace-pre-line leading-relaxed">{msg.text}</p>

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
