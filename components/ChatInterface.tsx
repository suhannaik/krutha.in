
import React, { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { GeminiService } from '../services/geminiService';
import { FarmerProfile, ChatMessage } from '../types';
import { BottomNavigation } from './BottomNavigation';
import { ChatBubble } from './ChatBubble';
import { dbPromise, getAllChatMessages } from '../src/utils/offlineDb';
import { compressImage } from '../utils/imageCompressor';
import { enqueueOfflineChat, syncOfflineQueue } from '../utils/offlineQueue';
import { speakDiagnosticResponse } from '../utils/speechSynthesis';
import { 
  PaperAirplaneIcon, 
  PhotoIcon, 
  SparklesIcon,
  CheckBadgeIcon,
  MicrophoneIcon,
  SpeakerWaveIcon,
  ChartBarIcon,
  CloudIcon,
  WifiIcon
} from '@heroicons/react/24/outline';

interface ChatInterfaceProps {
  profile: FarmerProfile;
  onSearch: (query: string) => void;
  initialQuery?: string;
  activeTab: 'chat' | 'mandi' | 'schemes';
  setActiveTab: (tab: 'chat' | 'mandi' | 'schemes') => void;
  onChatReset?: () => void;
}

export const MAX_IMAGE_FALLBACK_BYTES = 5 * 1024 * 1024; // 5 MiB hard maximum fallback size

export function extractApiResponseText(data: any): string {
  if (!data || typeof data !== 'object') {
    console.warn('[GURU CHAT] extractApiResponseText received invalid data payload:', data);
    return '';
  }
  const text = typeof data.text === 'string' ? data.text.trim() : '';
  const reply = typeof data.reply === 'string' ? data.reply.trim() : '';
  const message = typeof data.message === 'string' ? data.message.trim() : '';
  const response = typeof data.response === 'string' ? data.response.trim() : '';

  const resolved = text || reply || message || response;
  if (!resolved) {
    console.warn('[GURU CHAT] Warning: API response contained empty text across all fields (text, reply, message, response). Avoiding appending empty bubble.', data);
  }
  return resolved;
}

export function sanitizeChatErrorMessage(rawError: any, isKannada: boolean): string {
  const text = typeof rawError === 'string' ? rawError : rawError?.message || '';

  const isTechnical =
    !text ||
    /FirebaseError|PERMISSION_DENIED|INTERNAL|500|404|403|fetch|NetworkError|TypeError|SyntaxError|at (?:server|node|dist|src)\b|http:\/\/|https:\/\/|apiKey|process\.env/i.test(text);

  if (isTechnical) {
    return isKannada
      ? 'ಕೃಷಿ ಗುರು ಸೇವೆ ಪ್ರಸ್ತುತ ಲಭ್ಯವಿಲ್ಲ. ದಯವಿಟ್ಟು ನಿಮ್ಮ ಇಂಟರ್ನೆಟ್ ಸಂಪರ್ಕವನ್ನು ಪರೀಕ್ಷಿಸಿ ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.'
      : 'Guru AI service is temporarily unavailable. Please check your connection and try again.';
  }

  return text;
}

import { getRegionalStarterPrompts } from '../utils/starterPrompts';
export { getRegionalStarterPrompts };

const ChatInterface: React.FC<ChatInterfaceProps> = ({ 
  profile, 
  onSearch, 
  initialQuery,
  activeTab,
  setActiveTab,
  onChatReset
}) => {
  console.log("ChatInterface rendering, active language:", profile.language);
  const isKannada = profile.language === 'Kannada';
  const starterPrompts = getRegionalStarterPrompts(profile, isKannada);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [statusText, setStatusText] = useState('Krutha is thinking...');
  const [isListening, setIsListening] = useState(false);
  const [voiceAssistEnabled, setVoiceAssistEnabled] = useState(profile.voiceAssistEnabled ?? false);
  const [selectedImage, setSelectedImage] = useState<string | null>(null);
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const [imageError, setImageError] = useState<string | null>(null);
  const currentUserId = profile?.user?.id;

  const [isOnline, setIsOnline] = useState(typeof navigator !== 'undefined' ? navigator.onLine : true);
  const abortControllerRef = useRef<AbortController | null>(null);
  const isSendingRef = useRef(false);

  // Load user-scoped chat history on mount
  useEffect(() => {
    let isMounted = true;
    if (currentUserId) {
      getAllChatMessages(currentUserId).then(saved => {
        if (isMounted && saved.length > 0) {
          setMessages(prev => {
            if (prev.length === 0) {
              return saved.map(s => ({
                id: s.id,
                role: s.role,
                text: s.text,
                image: s.imageUri,
                status: s.status,
                sources: []
              }));
            }
            return prev;
          });
        }
      }).catch(err => console.warn('Failed to load user chat history:', err));
    }
    return () => { isMounted = false; };
  }, [currentUserId]);

  // Cleanup active Guru requests on unmount
  useEffect(() => {
    return () => {
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
        abortControllerRef.current = null;
      }
    };
  }, []);

  // Monitor network status and auto-replay offline queue ONLY on actual reconnection
  useEffect(() => {
    const handleOnline = async () => {
      setIsOnline(true);
      // Only replay offline queue if chat is NOT currently active
      if (isLoading) return;

      // Strict User Isolation: only replay if an explicit authenticated user ID exists
      if (!currentUserId || typeof currentUserId !== 'string' || !currentUserId.trim()) {
        return;
      }

      try {
        await syncOfflineQueue(currentUserId, async (item) => {
          // Double safeguard: item must strictly belong to currentUserId
          if (item.userId !== currentUserId) {
            return false;
          }

          try {
            const res = await fetch('/api/ai/chat', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                query: item.prompt,
                profile,
                imageBase64: item.imageDataUri
              })
            });

            if (!res.ok) {
              return false;
            }

            const data = await res.json().catch(() => null);
            if (!data || !data.success || !data.text || typeof data.text !== 'string') {
              return false;
            }

            const modelMessageId = `replay_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
            const replayedModelMessage: ChatMessage = {
              id: modelMessageId,
              role: 'model',
              text: data.text,
              status: 'synced',
              sources: []
            };

            // Display assistant response in active chat session and update pending user status
            setMessages(prev => {
              const updated = prev.map(m =>
                (m.role === 'user' && m.text === item.prompt && m.status === 'pending')
                  ? { ...m, status: 'synced' as const }
                  : m
              );
              return [...updated, replayedModelMessage];
            });

            // Persist model response in IndexedDB with user scope
            const db = await dbPromise;
            await db.put('chat_messages', {
              id: modelMessageId,
              userId: currentUserId,
              role: 'model',
              text: data.text,
              status: 'synced',
              timestamp: Date.now()
            });

            return true;
          } catch (syncErr) {
            console.warn('[OFFLINE QUEUE] Sync replay failed:', syncErr);
            return false;
          }
        });
      } catch (err) {
        console.warn('[OFFLINE QUEUE] Sync error caught:', err);
      }
    };
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [profile, isLoading, currentUserId]);

  const chatEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (initialQuery) {
      handleSend(initialQuery);
    }
  }, [initialQuery]);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const gemini = useRef(new GeminiService());
  const recognitionRef = useRef<any>(null);

  useEffect(() => {
    if (typeof window !== 'undefined' && ('SpeechRecognition' in window || 'webkitSpeechRecognition' in window)) {
      const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
      recognitionRef.current = new SpeechRecognition();
      recognitionRef.current.continuous = false;
      recognitionRef.current.interimResults = false;
      if (profile.language === 'Kannada' || profile.language === 'kn') {
        recognitionRef.current.lang = 'kn-IN';
      } else if (profile.language === 'Hindi' || profile.language === 'hi') {
        recognitionRef.current.lang = 'hi-IN';
      } else {
        recognitionRef.current.lang = 'en-IN';
      }

      recognitionRef.current.onresult = (event: any) => {
        const transcript = event.results[0][0].transcript;
        setInput(transcript);
        setIsListening(false);
        handleSend(`[VOICE] ${transcript}`);
      };

      recognitionRef.current.onerror = (event: any) => {
        console.warn('[VOICE] Speech recognition error:', event.error);
        setIsListening(false);
        const isKn = profile.language === 'Kannada' || profile.language === 'kn';
        if (event.error === 'language-not-supported' || event.error === 'service-not-allowed') {
          setVoiceError(
            isKn
              ? 'ಈ ಸಾಧನದಲ್ಲಿ ಕನ್ನಡ ಧ್ವನಿ ಇನ್ಪುಟ್ ಲಭ್ಯವಿಲ್ಲ.'
              : 'Voice input is not supported for this language on this device.'
          );
        } else if (event.error === 'not-allowed') {
          setVoiceError(
            isKn
              ? 'ಧ್ವನಿ ರೆಕಾರ್ಡಿಂಗ್ ಅನುಮತಿ ನಿರಾಕರಿಸಲಾಗಿದೆ. ದಯವಿಟ್ಟು ಮೈಕ್ರೊಫೋನ್ ಅನುಮತಿ ನೀಡಿ.'
              : 'Microphone permission was denied. Please allow microphone access.'
          );
        } else if (event.error !== 'no-speech') {
          setVoiceError(
            isKn
              ? 'ಧ್ವನಿ ಗುರುತಿಸುವಲ್ಲಿ ತೊಂದರೆಯಾಗಿದೆ. ದಯವಿಟ್ಟು ಮತ್ತೊಮ್ಮೆ ಪ್ರಯತ್ನಿಸಿ.'
              : 'Voice recognition encountered an issue. Please try again.'
          );
        }
      };

      recognitionRef.current.onend = () => {
        setIsListening(false);
      };
    } else {
      recognitionRef.current = null;
    }
  }, [profile.language]);

  useEffect(() => {
    // Persist voice assist preference
    if (profile) {
      const needsUpdate = profile.voiceAssistEnabled !== voiceAssistEnabled;
      if (needsUpdate) {
        fetch('/api/profile', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ ...profile, voiceAssistEnabled })
        });
      }
    }
  }, [voiceAssistEnabled]);

  const toggleListening = () => {
    setVoiceError(null);
    if (isListening) {
      try {
        recognitionRef.current?.stop();
      } catch (e) {
        // ignore stop error
      }
      setIsListening(false);
    } else {
      if (recognitionRef.current) {
        try {
          setIsListening(true);
          recognitionRef.current.start();
        } catch (err) {
          console.warn('[VOICE] Failed to start speech recognition:', err);
          setIsListening(false);
          const isKn = profile.language === 'Kannada' || profile.language === 'kn';
          setVoiceError(
            isKn
              ? 'ಈ ಸಾಧನದಲ್ಲಿ ಕನ್ನಡ ಧ್ವನಿ ಇನ್ಪುಟ್ ಲಭ್ಯವಿಲ್ಲ ಅಥವಾ ಆರಂಭಿಸಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ.'
              : 'Voice input is not available on this device or could not be started.'
          );
        }
      } else {
        const isKn = profile.language === 'Kannada' || profile.language === 'kn';
        setVoiceError(
          isKn
            ? 'ಈ ಸಾಧನದಲ್ಲಿ ಕನ್ನಡ ಧ್ವನಿ ಇನ್ಪುಟ್ ಲಭ್ಯವಿಲ್ಲ.'
            : 'Kannada voice input is not available on this device.'
        );
      }
    }
  };

  const scrollToBottom = () => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(scrollToBottom, [messages]);

  const handleSend = async (customInput?: string) => {
    // Immediate synchronous submission guard to prevent rapid double submission
    if (isSendingRef.current) return;
    if (isLoading) return;

    const textToSend = customInput || input;
    const currentSelectedImage = selectedImage;
    if (!textToSend.trim() && !currentSelectedImage) return;

    isSendingRef.current = true;
    let currentController: AbortController | null = null;

    try {
      onSearch(textToSend);

      const userMsgId = Date.now().toString();
      const currentlyOnline = navigator.onLine;

      const userMessage: ChatMessage = {
        id: userMsgId,
        role: 'user',
        text: textToSend,
        image: currentSelectedImage || undefined,
        status: currentlyOnline ? 'synced' : 'pending'
      };

      setMessages(prev => [...prev, userMessage]);
      setInput('');
      setSelectedImage(null);

      // 1. Save user action instantly to local IndexedDB (Non-blocking)
      if (currentlyOnline) {
        dbPromise
          .then(db => db.put('chat_messages', {
            id: userMsgId,
            userId: currentUserId,
            role: 'user',
            text: textToSend,
            imageUri: currentSelectedImage || undefined,
            status: 'synced',
            timestamp: Date.now()
          }))
          .catch(e => console.warn('IndexedDB save failed:', e));
      } else {
        enqueueOfflineChat(textToSend, currentSelectedImage || undefined, currentUserId)
          .catch(e => console.warn('Offline enqueue failed:', e));
      }

      // --- OFFLINE EXECUTION PATH ---
      if (!currentlyOnline) {
        setIsLoading(true);
        setStatusText('Running offline edge AI diagnosis...');

        let localResponseText = "⚠️ You are offline. Saved your message to sync when connection restores.";

        if (currentSelectedImage) {
          try {
            const img = document.createElement('img');
            img.src = currentSelectedImage;
            await new Promise((resolve, reject) => {
              img.onload = resolve;
              img.onerror = reject;
            });

            const { classifyDiseaseOffline } = await import('../src/services/localDiseaseScanner');
            const result = await classifyDiseaseOffline(img);

            localResponseText = `[Offline Local AI Diagnosis]\n` +
              `• Detected Condition: ${result.disease}\n` +
              `• Confidence: ${result.confidence}%\n\n` +
              `💡 Immediate Offline Tip: Remove affected leaves and avoid overhead watering. Full diagnosis will re-sync with Gemini when online.`;
          } catch (e) {
            console.error('Offline disease scan failed:', e);
            localResponseText = "⚠️ You are offline. Could not run local ML scan. Message saved for online sync.";
          }
        }

        const offlineModelMsgId = (Date.now() + 1).toString();
        const offlineModelMessage: ChatMessage = {
          id: offlineModelMsgId,
          role: 'model',
          text: localResponseText,
          isOffline: true,
          status: 'local_only',
          sources: []
        };

        try {
          const db = await dbPromise;
          await db.put('chat_messages', {
            id: offlineModelMsgId,
            userId: currentUserId,
            role: 'model',
            text: localResponseText,
            status: 'local_only',
            timestamp: Date.now() + 1
          });
        } catch (e) {
          console.warn('IndexedDB save failed:', e);
        }

        setMessages(prev => [...prev, offlineModelMessage]);
        setIsLoading(false);
        return;
      }

      // --- ONLINE EXECUTION PATH ---
      setIsLoading(true);
      setStatusText('Krutha is thinking...');

      // Abort any prior in-flight request before launching a new one
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
      }
      currentController = new AbortController();
      abortControllerRef.current = currentController;

      // Save search history
      const updatedSearches = Array.from(new Set([textToSend, ...(profile.lastSearches || [])])).slice(0, 5);
      fetch('/api/profile', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...profile, lastSearches: updatedSearches })
      }).catch(() => {});

      const isVoice = !!customInput?.startsWith("[VOICE]") || isListening;
      const cleanInput = isVoice ? textToSend.replace("[VOICE]", "").trim() : textToSend;

      const conversationHistory = messages.map(m => ({
        role: m.role,
        message: m.text
      }));

      const farmContext = {
        district: profile.district || profile.location || '',
        crops: profile.preferredCrops || [],
        soilData: profile.soilHealthReport || null
      };

      const language = profile.language || 'English';

      const response = await fetch('/api/ai/chat', {
        method: 'POST',
        signal: currentController.signal,
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'application/json'
        },
        body: JSON.stringify({
          message: cleanInput,
          language,
          conversationHistory,
          farmContext,
          imageBase64: userMessage.image || undefined,
          isVoiceRequest: isVoice
        })
      });

      // Prevent an older or aborted request from mutating state if superseded
      if (currentController.signal.aborted || abortControllerRef.current !== currentController) {
        return;
      }

      const data = await response.json().catch(() => null);

      if (!response.ok || !data || data.success === false) {
        const errorMsg = data?.error || 'AI service temporarily unavailable';
        throw new Error(errorMsg);
      }

      // Check again after json parsing in case request was aborted during parsing
      if (currentController.signal.aborted || abortControllerRef.current !== currentController) {
        return;
      }

      if (process.env.NODE_ENV !== 'production') {
        console.log('[GURU CHAT DIAGNOSTIC] Parsed response data:', { success: data?.success, type: data?.type, hasText: !!data?.text, hasReply: !!data?.reply });
      }

      let responseText = extractApiResponseText(data);
      if (!responseText) {
        throw new Error(profile.language === 'Kannada' || profile.language === 'kn'
          ? 'ಉತ್ತರ ಖಾಲಿಯಾಗಿದೆ. ದಯವಿಟ್ಟು ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.'
          : 'Krutha received an empty answer. Please try again.');
      }
      const modelMessageId = (Date.now() + 1).toString();

      // Parse optional media tags if any in text
      let videoUrl: string | undefined;
      let pdfUrl: string | undefined;
      let moreInfo: string | undefined;

      const videoMatch = responseText.match(/\[VIDEO_GUIDE:\s*(https?:\/\/[^\s\]]+)\]/i);
      if (videoMatch) {
        videoUrl = videoMatch[1];
        responseText = responseText.replace(/\[VIDEO_GUIDE:\s*https?:\/\/[^\s\]]+\]/i, '').trim();
      }

      const pdfMatch = responseText.match(/\[PDF_GUIDE:\s*([^\]]+)\]/i);
      if (pdfMatch) {
        pdfUrl = pdfMatch[1];
        responseText = responseText.replace(/\[PDF_GUIDE:\s*[^\]]+\]/i, '').trim();
      }

      const infoMatch = responseText.match(/\[MORE_INFO:\s*([^\]]+)\]/i);
      if (infoMatch) {
        moreInfo = infoMatch[1];
        responseText = responseText.replace(/\[MORE_INFO:\s*[^\]]+\]/i, '').trim();
      }

      // Strip obsolete video prompt tags if any so they never leak into user-facing text
      responseText = responseText.replace(/\[VIDEO_PROMPT:\s*[^\]]+\]/gi, '').trim();

      const newModelMessage: ChatMessage = {
        id: modelMessageId,
        role: 'model',
        text: responseText,
        videoUrl,
        pdfUrl,
        moreInfo,
        status: 'synced',
        sources: []
      };

      setMessages(prev => [...prev, newModelMessage]);

      // Save completed response to IndexedDB (Non-blocking)
      dbPromise
        .then(db => db.put('chat_messages', {
          id: modelMessageId,
          userId: currentUserId,
          role: 'model',
          text: responseText,
          status: 'synced',
          timestamp: Date.now()
        }))
        .catch(e => console.warn('IndexedDB save failed:', e));

      if (voiceAssistEnabled) {
        handleSpeak(responseText);
      }
    } catch (err: any) {
      // Distinguish AbortError from genuine network/server failures
      const isAbort = err?.name === 'AbortError' || currentController.signal.aborted;
      if (isAbort) {
        console.log('[GURU CHAT] Request was aborted cleanly. Suppressing error UI.');
        return;
      }

      console.error('Guru Chat Error:', err);
      const errorId = (Date.now() + 1).toString();
      const isKn = profile.language === 'Kannada' || profile.language === 'kn';
      const displayError = sanitizeChatErrorMessage(err?.message, isKn);

      setMessages(prev => [...prev, {
        id: errorId,
        role: 'model',
        text: `⚠️ ${displayError}`,
        sources: []
      }]);
    } finally {
      // Ensure finally cleanup clears the controller reference and loading state
      // ONLY for the currently active request so a superseded request does not clear a newer request's loading state
      if (abortControllerRef.current === currentController) {
        abortControllerRef.current = null;
        setIsLoading(false);
      }
      isSendingRef.current = false;
    }
  };

  const handleSpeak = async (text: string) => {
    const langCode = profile.language === 'Kannada' ? 'kn-IN' : profile.language === 'Hindi' ? 'hi-IN' : 'en-IN';
    await speakDiagnosticResponse(text, langCode);
  };

  const getYouTubeEmbedUrl = (url: string) => {
    const regExp = /^.*(youtu.be\/|v\/|u\/\w\/|embed\/|watch\?v=|\&v=)([^#\&\?]*).*/;
    const match = url.match(regExp);
    if (match && match[2].length === 11) {
      return `https://www.youtube.com/embed/${match[2]}`;
    }
    return null;
  };

  return (
    <div className="h-full max-w-5xl mx-auto flex flex-col relative px-4 py-4">
      {/* Offline Status Badge */}
      {!isOnline && (
        <motion.div 
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          className="mb-3 px-4 py-2.5 bg-amber-500/10 dark:bg-amber-950/40 border border-amber-500/20 rounded-2xl flex items-center justify-between gap-3 text-xs font-bold text-amber-700 dark:text-amber-300 shadow-sm"
        >
          <div className="flex items-center gap-2">
            <WifiIcon className="w-4 h-4 text-amber-600 animate-pulse" />
            <span>Offline Mode Active: Local Edge AI & IndexedDB active</span>
          </div>
          <span className="text-[10px] uppercase font-black tracking-wider px-2 py-0.5 bg-amber-500/20 rounded-md">
            Local Only
          </span>
        </motion.div>
      )}

      <div className="flex-1 overflow-y-auto space-y-6 pr-2 mb-4 scrollbar-hide perspective-1000 scroll-smooth pb-8">
        <AnimatePresence mode="popLayout">
          {messages.length === 0 && (
            <motion.div 
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              className="flex flex-col items-center justify-center min-h-[60vh] text-center space-y-8 py-10"
            >
              
              <div className="space-y-2">
                <h2 className="text-4xl font-black text-stone-800 dark:text-stone-100 tracking-tight">
                  {isKannada ? 'ಕೃತಾ: ನಿಮ್ಮ ಕೃಷಿ ಗುರು' : 'Krutha: Your AI Guru'}
                </h2>
                <p className="max-w-md mx-auto text-stone-500 dark:text-stone-400 font-medium">
                  {isKannada 
                    ? 'ನೈಜ ಸಮಯದ ಎಪಿಎಂಸಿ ಮಾರುಕಟ್ಟೆ ದರಗಳು ಮತ್ತು ನಿಖರ ಕೃಷಿ ಸಲಹೆ ಪಡೆಯಿರಿ.' 
                    : 'Get real-time Mandi rates and expert crop advice.'}
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 w-full max-w-2xl px-4">
                {starterPrompts.map((q, i) => (
                  <motion.button 
                    key={i} 
                    whileHover={{ scale: 1.02, x: 4 }}
                    whileTap={{ scale: 0.97 }}
                    disabled={isLoading}
                    onClick={() => handleSend(q)} 
                    className="p-5 text-left bg-white dark:bg-stone-900 border-b-4 border-r-4 border-stone-200 dark:border-stone-800 rounded-2xl hover:border-green-500 hover:text-green-800 dark:hover:border-green-500 dark:hover:text-green-300 active:bg-green-50 dark:active:bg-stone-800 active:border-green-600 transition-all font-bold text-stone-600 dark:text-stone-300 shadow-sm min-h-[44px] cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed select-none"
                  >
                    {q}
                  </motion.button>
                ))}
              </div>
            </motion.div>
          )}

          {messages.map((m, index) => (
            <React.Fragment key={m.id}>
              <ChatBubble 
                message={m}
                isKannada={isKannada}
                onSpeak={handleSpeak}
                onMoreInfo={handleSend}
                onCheckNearbyPrice={(fert) => {
                  if (setActiveTab) {
                    setActiveTab('mandi');
                  }
                  handleSend(`Check authorized dealer market rates and APMC price for ${fert} in ${profile.district || profile.location || 'Karnataka'}`);
                }}
                getYouTubeEmbedUrl={getYouTubeEmbedUrl}
              />
            </React.Fragment>
          ))}
        </AnimatePresence>
        
        {isLoading && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="flex justify-start">
            <div className="bg-white rounded-2xl px-5 py-3.5 shadow-lg border border-stone-100 flex items-center gap-3">
              <div className="flex gap-1.5">
                <motion.div animate={{ scale: [1, 1.5, 1] }} transition={{ repeat: Infinity, duration: 1 }} className="w-2.5 h-2.5 bg-green-600 rounded-full" />
                <motion.div animate={{ scale: [1, 1.5, 1] }} transition={{ repeat: Infinity, duration: 1, delay: 0.2 }} className="w-2.5 h-2.5 bg-green-600 rounded-full" />
                <motion.div animate={{ scale: [1, 1.5, 1] }} transition={{ repeat: Infinity, duration: 1, delay: 0.4 }} className="w-2.5 h-2.5 bg-green-600 rounded-full" />
              </div>
              <span className="text-xs font-semibold text-stone-600 tracking-wide">{statusText}</span>
            </div>
          </motion.div>
        )}
        <div ref={chatEndRef} className="h-4" />
      </div>

      {/* Bottom Navigation tabs rendered ABOVE the search bar to prevent overlapping */}
      <div className="w-full pb-3 pt-2 shrink-0">
        <BottomNavigation 
          activeTab={activeTab} 
          setActiveTab={setActiveTab} 
          onChatReset={onChatReset} 
          isKannada={isKannada}
        />
      </div>

      <div className="relative mt-auto pt-1">
        <AnimatePresence>
          {voiceError && (
            <motion.div
              id="chat-voice-error"
              role="alert"
              aria-live="assertive"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 8 }}
              className="mb-2 p-3 bg-amber-50 dark:bg-amber-950/60 border border-amber-200 dark:border-amber-800 rounded-2xl flex items-center justify-between text-xs text-amber-900 dark:text-amber-200 shadow-xs"
            >
              <div className="flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-amber-500 shrink-0" />
                <span className="font-semibold">{voiceError}</span>
              </div>
              <button
                type="button"
                id="btn-dismiss-voice-error"
                onClick={() => setVoiceError(null)}
                className="ml-2 text-amber-700 hover:text-amber-900 dark:text-amber-400 dark:hover:text-amber-200 font-bold px-2 py-0.5 rounded-lg cursor-pointer min-h-[44px] min-w-[44px] flex items-center justify-center"
                aria-label={profile.language === 'Kannada' ? 'ದೋಷ ಸಂದೇಶ ಮುಚ್ಚಿ' : 'Dismiss error'}
                title="Dismiss"
              >
                ✕
              </button>
            </motion.div>
          )}
          {imageError && (
            <motion.div
              id="chat-image-error"
              role="alert"
              aria-live="assertive"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 8 }}
              className="mb-2 p-3 bg-amber-50 dark:bg-amber-950/60 border border-amber-200 dark:border-amber-800 rounded-2xl flex items-center justify-between text-xs text-amber-900 dark:text-amber-200 shadow-xs"
            >
              <div className="flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-amber-500 shrink-0" />
                <span className="font-semibold">{imageError}</span>
              </div>
              <button
                type="button"
                id="btn-dismiss-image-error"
                onClick={() => setImageError(null)}
                className="ml-2 text-amber-700 hover:text-amber-900 dark:text-amber-400 dark:hover:text-amber-200 font-bold px-2 py-0.5 rounded-lg cursor-pointer min-h-[44px] min-w-[44px] flex items-center justify-center"
                aria-label={profile.language === 'Kannada' ? 'ದೋಷ ಸಂದೇಶ ಮುಚ್ಚಿ' : 'Dismiss error'}
                title="Dismiss"
              >
                ✕
              </button>
            </motion.div>
          )}
        </AnimatePresence>
        <motion.div 
          layout
          className="bg-white dark:bg-stone-900 p-2 rounded-[24px] sm:rounded-[32px] shadow-2xl border border-stone-200 dark:border-stone-800 relative overflow-hidden"
        >
          <div className="flex items-center gap-0 sm:gap-1">
            <input 
              type="file" 
              ref={fileInputRef} 
              onChange={async (e) => {
                const file = e.target.files?.[0];
                if (file) {
                  try {
                    const compressedBase64 = await compressImage(file, 1080, 0.8);
                    setSelectedImage(compressedBase64);
                    setImageError(null);
                  } catch (err) {
                    console.error('Image compression failed, inspecting fallback size:', err);
                    if (file.size > MAX_IMAGE_FALLBACK_BYTES) {
                      const isKn = profile.language === 'Kannada' || profile.language === 'kn';
                      const errMsg = isKn
                        ? 'ಚಿತ್ರದ ಗಾತ್ರ ತುಂಬಾ ದೊಡ್ಡದಾಗಿದೆ (ಗರಿಷ್ಠ 5MB). ದಯವಿಟ್ಟು ಚಿಕ್ಕ ಫೋಟೋ ಆಯ್ಕೆಮಾಡಿ.'
                        : 'Image is too large (maximum 5MB for uncompressed photos). Please choose a smaller photo or compress it.';
                      setImageError(errMsg);
                      if (fileInputRef.current) {
                        fileInputRef.current.value = '';
                      }
                      return;
                    }
                    const reader = new FileReader();
                    reader.onloadend = () => {
                      setSelectedImage(reader.result as string);
                      setImageError(null);
                    };
                    reader.readAsDataURL(file);
                  }
                }
              }} 
              className="hidden" 
              accept="image/*" 
            />
            <button 
              onClick={() => fileInputRef.current?.click()}
              className="p-3 sm:p-4 text-stone-500 hover:text-green-700 hover:bg-green-50 dark:hover:bg-green-950/40 rounded-full transition-all shrink-0"
            >
              <PhotoIcon className="w-6 h-6 sm:w-7 sm:h-7" />
            </button>

            <button 
              onClick={toggleListening}
              className={`p-3 sm:p-4 rounded-full transition-all shrink-0 ${isListening ? 'bg-red-100 text-red-600 animate-pulse' : 'text-stone-500 hover:text-green-700 hover:bg-green-50 dark:hover:bg-green-950/40'}`}
            >
              <MicrophoneIcon className="w-6 h-6 sm:w-7 sm:h-7" />
            </button>
            
            <div className="flex-1 relative">
              <AnimatePresence>
                {selectedImage && (
                  <motion.div 
                    initial={{ scale: 0, y: 20 }}
                    animate={{ scale: 1, y: 0 }}
                    exit={{ scale: 0, y: 20 }}
                    className="absolute -top-24 left-0 bg-white dark:bg-stone-900 p-1.5 rounded-xl shadow-2xl border-2 border-green-500 z-50"
                  >
                    <img src={selectedImage} alt="Preview" className="h-14 w-14 sm:h-16 sm:w-16 object-cover rounded-lg shadow-inner" />
                    <button 
                      onClick={() => setSelectedImage(null)}
                      className="absolute -top-2 -right-2 bg-red-500 text-white rounded-full w-6 h-6 flex items-center justify-center shadow-lg border-2 border-white font-bold"
                    >
                      ×
                    </button>
                  </motion.div>
                )}
              </AnimatePresence>
              <input 
                type="text" 
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleSend()}
                placeholder={isKannada ? "ನಿಮ್ಮ ಕೃಷಿ ಪ್ರಶ್ನೆಯನ್ನು ಕೇಳಿ..." : "Ask your agricultural guru..."}
                className="w-full bg-transparent p-3 sm:p-4 outline-none text-stone-800 dark:text-stone-100 placeholder:text-stone-400 font-bold text-sm sm:text-base md:text-lg"
              />
            </div>

            <button 
              onClick={() => handleSend()}
              disabled={isLoading || (!input.trim() && !selectedImage)}
              className="w-10 h-10 sm:w-12 sm:h-12 bg-green-700 text-white rounded-full flex items-center justify-center disabled:opacity-30 disabled:shadow-none mr-2 shrink-0 shadow-lg active:scale-90 transition-transform"
            >
              <PaperAirplaneIcon className="w-5 h-5 sm:w-6 sm:h-6" />
            </button>
          </div>
        </motion.div>
      </div>
    </div>
  );
};

export default ChatInterface;
