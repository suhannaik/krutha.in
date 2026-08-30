
import React, { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { GeminiService } from '../services/geminiService';
import { FarmerProfile, ChatMessage, AdBanner } from '../types';
import { BottomNavigation } from './BottomNavigation';
import { useBufferedStream } from '../hooks/useBufferedStream';
import { ChatBubble } from './ChatBubble';
import { dbPromise } from '../src/utils/offlineDb';
import { classifyDiseaseOffline } from '../src/services/localDiseaseScanner';
import { compressImage } from '../utils/imageCompressor';
import { enqueueOfflineChat, syncOfflineQueue } from '../utils/offlineQueue';
import { speakDiagnosticResponse } from '../utils/speechSynthesis';
import { 
  PaperAirplaneIcon, 
  PhotoIcon, 
  VideoCameraIcon,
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

const ChatInterface: React.FC<ChatInterfaceProps> = ({ 
  profile, 
  onSearch, 
  initialQuery,
  activeTab,
  setActiveTab,
  onChatReset
}) => {
  console.log("ChatInterface rendering, active language:", profile.language);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [statusText, setStatusText] = useState('Krutha is thinking...');
  const [isListening, setIsListening] = useState(false);
  const [voiceAssistEnabled, setVoiceAssistEnabled] = useState(profile.voiceAssistEnabled ?? false);
  const [generatingVideo, setGeneratingVideo] = useState(false);
  const [selectedImage, setSelectedImage] = useState<string | null>(null);

  const [isOnline, setIsOnline] = useState(typeof navigator !== 'undefined' ? navigator.onLine : true);
  const { streamedText, pushChunk, resetStream } = useBufferedStream();
  const activeModelMessageIdRef = useRef<string | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);

  // Monitor network status and auto-replay offline queue on reconnection
  useEffect(() => {
    const handleOnline = async () => {
      setIsOnline(true);
      console.log('[OFFLINE QUEUE] Connection restored. Replaying pending offline messages...');
      await syncOfflineQueue(async (item) => {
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
          return res.ok;
        } catch (syncErr) {
          console.error('[OFFLINE QUEUE] Sync replay failed:', syncErr);
          return false;
        }
      });
    };
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    // Initial check on mount
    if (navigator.onLine) {
      handleOnline();
    }

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [profile]);

  // Synchronize batched streamedText into the active model message
  useEffect(() => {
    if (activeModelMessageIdRef.current && streamedText) {
      const activeId = activeModelMessageIdRef.current;
      setMessages(prev => prev.map(m => 
        m.id === activeId ? { ...m, text: streamedText } : m
      ));
    }
  }, [streamedText]);

  const handleVideoGeneration = (prompt: string) => {
    setGeneratingVideo(true);
    // In a real app, this would call a video gen API like Runway or Sora
    setTimeout(() => {
      setGeneratingVideo(false);
      alert("Video generation successfully queued! You will receive a notification when it's ready.");
    }, 5000);
  };
  const [activeAds, setActiveAds] = useState<AdBanner[]>([]);
  const chatEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (initialQuery) {
      handleSend(initialQuery);
    }
  }, [initialQuery]);

  useEffect(() => {
    fetchAds();
  }, []);

  const fetchAds = async () => {
    try {
      const res = await fetch('/api/ads/active');
      if (res.ok) setActiveAds(await res.json());
    } catch (err) {
      console.error('Failed to fetch ads', err);
    }
  };
  const fileInputRef = useRef<HTMLInputElement>(null);
  const gemini = useRef(new GeminiService());
  const recognitionRef = useRef<any>(null);

  useEffect(() => {
    if (typeof window !== 'undefined' && ('SpeechRecognition' in window || 'webkitSpeechRecognition' in window)) {
      const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
      recognitionRef.current = new SpeechRecognition();
      recognitionRef.current.continuous = false;
      recognitionRef.current.interimResults = false;
      recognitionRef.current.lang = profile.language === 'Hindi' ? 'hi-IN' : 'en-IN';

      recognitionRef.current.onresult = (event: any) => {
        const transcript = event.results[0][0].transcript;
        setInput(transcript);
        setIsListening(false);
        handleSend(`[VOICE] ${transcript}`);
      };

      recognitionRef.current.onerror = (event: any) => {
        console.error('Speech recognition error', event.error);
        setIsListening(false);
      };

      recognitionRef.current.onend = () => {
        setIsListening(false);
      };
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
    if (isListening) {
      recognitionRef.current?.stop();
    } else {
      if (recognitionRef.current) {
        setIsListening(true);
        recognitionRef.current.start();
      } else {
        alert("Speech recognition not supported in your browser.");
      }
    }
  };

  const scrollToBottom = () => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(scrollToBottom, [messages]);

  const handleSend = async (customInput?: string) => {
    const textToSend = customInput || input;
    const currentSelectedImage = selectedImage;
    if (!textToSend.trim() && !currentSelectedImage) return;
    if (isLoading) return;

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

    // 1. Save user action instantly to local IndexedDB (Optimistic Update)
    try {
      const db = await dbPromise;
      await db.put('chat_messages', {
        id: userMsgId,
        role: 'user',
        text: textToSend,
        imageUri: currentSelectedImage || undefined,
        status: currentlyOnline ? 'synced' : 'pending',
        timestamp: Date.now()
      });

      // If offline, enqueue into robust PWA replay queue
      if (!currentlyOnline) {
        await enqueueOfflineChat(textToSend, currentSelectedImage || undefined);
      }
    } catch (e) {
      console.warn('IndexedDB save failed:', e);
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

    // Save search history
    const updatedSearches = Array.from(new Set([textToSend, ...(profile.lastSearches || [])])).slice(0, 5);
    fetch('/api/profile', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...profile, lastSearches: updatedSearches })
    });

    // Setup 30-Second Timeout AbortController
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }
    const controller = new AbortController();
    abortControllerRef.current = controller;

    const timeoutId = setTimeout(() => {
      setStatusText('Still searching APMC and agricultural database...');
    }, 10000);

    const maxTimeoutId = setTimeout(() => {
      controller.abort();
      setIsLoading(false);
      setMessages(prev => [
        ...prev,
        {
          id: (Date.now() + 1).toString(),
          role: 'model',
          text: '⚠️ Response timed out. Krutha could not establish a stable connection. Please click retry.',
          sources: []
        }
      ]);
    }, 30000);

    let accumulatedText = '';
    let finalResponse: any = null;
    let modelMessageId = '';

    resetStream();
    activeModelMessageIdRef.current = null;

    try {
      const isVoice = !!customInput?.startsWith("[VOICE]") || isListening;
      const cleanInput = isVoice ? textToSend.replace("[VOICE]", "").trim() : textToSend;

      const stream = gemini.current.getDeepAnswerStream(
        cleanInput, 
        profile, 
        userMessage.image, 
        isVoice,
        controller.signal
      );
      
      for await (const chunk of stream) {
        const chunkText = chunk.text || "";
        accumulatedText += chunkText;
        finalResponse = chunk;

        if (!modelMessageId) {
          // First chunk: clear timeouts, create the model message and hide loading indicator immediately
          clearTimeout(timeoutId);
          clearTimeout(maxTimeoutId);
          modelMessageId = (Date.now() + 1).toString();
          activeModelMessageIdRef.current = modelMessageId;
          const initialModelMessage: ChatMessage = {
            id: modelMessageId,
            role: 'model',
            text: chunkText,
            status: 'synced',
            sources: []
          };
          setMessages(prev => [...prev, initialModelMessage]);
          setIsLoading(false); // Hide loading animation as soon as first chunk arrives
        }

        if (chunkText) {
          pushChunk(chunkText);
        }
      }

      // If stream finished without any chunks arriving
      if (!modelMessageId) {
        clearTimeout(timeoutId);
        clearTimeout(maxTimeoutId);
        setIsLoading(false);
        if (accumulatedText) {
          modelMessageId = (Date.now() + 1).toString();
          activeModelMessageIdRef.current = modelMessageId;
          setMessages(prev => [...prev, {
            id: modelMessageId,
            role: 'model',
            text: accumulatedText,
            status: 'synced',
            sources: []
          }]);
        }
      }

      // After stream ends, extract metadata
      const rawGrounding = finalResponse?.candidates?.[0]?.groundingMetadata;
      const groundingSources = rawGrounding?.groundingChunks || [];
      const searchQueries = rawGrounding?.webSearchQueries || [];
      
      if (modelMessageId) {
        // Parse Structured Footer
        let videoUrl: string | undefined;
        let pdfUrl: string | undefined;
        let moreInfo: string | undefined;
        let videoPrompt: string | undefined;
        let processedText = accumulatedText;

        const videoMatch = processedText.match(/\[VIDEO_GUIDE:\s*(https?:\/\/[^\s\]]+)\]/i);
        if (videoMatch) {
          videoUrl = videoMatch[1];
          processedText = processedText.replace(/\[VIDEO_GUIDE:\s*https?:\/\/[^\s\]]+\]/i, '').trim();
        }

        const pdfMatch = processedText.match(/\[PDF_GUIDE:\s*([^\]]+)\]/i);
        if (pdfMatch) {
          pdfUrl = pdfMatch[1];
          processedText = processedText.replace(/\[PDF_GUIDE:\s*[^\]]+\]/i, '').trim();
        }

        const infoMatch = processedText.match(/\[MORE_INFO:\s*([^\]]+)\]/i);
        if (infoMatch) {
          moreInfo = infoMatch[1];
          processedText = processedText.replace(/\[MORE_INFO:\s*[^\]]+\]/i, '').trim();
        }

        const promptMatch = processedText.match(/\[VIDEO_PROMPT:\s*([^\]]+)\]/i);
        if (promptMatch) {
          videoPrompt = promptMatch[1];
          processedText = processedText.replace(/\[VIDEO_PROMPT:\s*[^\]]+\]/i, '').trim();
        }

        const parsedSources = groundingSources.length > 0
          ? groundingSources.map((s: any) => ({
              title: s.web?.title || s.maps?.title || 'APMC/Official Data',
              uri: s.web?.uri || s.maps?.uri || '#'
            }))
          : searchQueries.map((q: string) => ({
              title: `Search: ${q}`,
              uri: `https://www.google.com/search?q=${encodeURIComponent(q)}`
            }));

        setMessages(prev => prev.map(m => 
          m.id === modelMessageId ? { 
            ...m, 
            text: processedText,
            videoUrl,
            pdfUrl,
            moreInfo,
            videoPrompt,
            status: 'synced',
            sources: parsedSources
          } : m
        ));

        // Save completed response to IndexedDB
        try {
          const db = await dbPromise;
          await db.put('chat_messages', {
            id: modelMessageId,
            role: 'model',
            text: processedText,
            status: 'synced',
            timestamp: Date.now()
          });
        } catch (e) {
          console.warn('IndexedDB save failed:', e);
        }

        if (voiceAssistEnabled) {
          handleSpeak(processedText);
        }
      }

    } catch (err: any) {
      if (err.name === 'AbortError') {
        console.warn('Chat request aborted by user or timeout');
        return;
      }
      console.error(err);
      setIsLoading(false);
      const errorId = Date.now().toString();
      
      let errorMessage = "Sorry, I encountered an error. Please try again.";
      if (err.message?.includes("API Key missing or invalid")) {
        errorMessage = "⚠️ AI Guru is currently offline due to an invalid API Key. Please check your Google Cloud deployment settings.";
      } else if (err.message?.includes("AI Proxy failed") || err.message?.includes("Network error")) {
        errorMessage = "❌ Network error while communicating with Krutha. Please check your internet or server status and try again.";
      }

      setMessages(prev => [...prev, { 
        id: errorId, 
        role: 'model', 
        text: errorMessage,
        sources: []
      }]);
    } finally {
      clearTimeout(timeoutId);
      clearTimeout(maxTimeoutId);
      setIsLoading(false);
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

      {/* Top Ad Banner */}
      {activeAds.filter(ad => ad.position === 'top').map(ad => (
        <motion.a
          key={ad.id}
          href={ad.linkUrl}
          target="_blank"
          rel="noopener noreferrer"
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          className="mb-6 block w-full h-1/4 min-h-[160px] max-h-[240px] rounded-[32px] overflow-hidden shadow-2xl border border-stone-100 relative group bg-stone-100"
        >
          <img 
            src={ad.imageUrl} 
            className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-110" 
            alt={ad.title}
          />
          <div className="absolute inset-0 bg-linear-to-t from-black/80 via-black/20 to-transparent flex items-end p-8">
            <div className="space-y-1">
              <span className="text-white font-black text-2xl drop-shadow-2xl">
                {ad.title}
              </span>
              <p className="text-white/90 text-xs font-black uppercase tracking-[0.2em]">Sponsored Feature</p>
            </div>
          </div>
        </motion.a>
      ))}

      <div className="flex-1 overflow-y-auto space-y-6 pr-2 mb-4 scrollbar-hide perspective-1000 scroll-smooth pb-8">
        <AnimatePresence mode="popLayout">
          {messages.length === 0 && (
            <motion.div 
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              className="flex flex-col items-center justify-center min-h-[60vh] text-center space-y-8 py-10"
            >
              
              <div className="space-y-2">
                <h2 className="text-4xl font-black text-stone-800 dark:text-stone-100 tracking-tight">Krutha: Your AI Guru</h2>
                <p className="max-w-md mx-auto text-stone-500 dark:text-stone-400 font-medium">Get real-time Mandi rates and expert crop advice.</p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 w-full max-w-2xl px-4">
                {[
                  "Today's APMC rate for Wheat in MP?",
                  "Cotton Mandi price in Rajkot?",
                  "Best ratio for NPK in Sugarcane?",
                  "How to apply Urea safely?"
                ].map((q, i) => (
                  <motion.button 
                    key={i} 
                    whileHover={{ scale: 1.02, x: 5 }}
                    whileTap={{ scale: 0.98 }}
                    onClick={() => handleSend(q)} 
                    className="p-5 text-left bg-white dark:bg-stone-900 border-b-4 border-r-4 border-stone-200 dark:border-stone-800 rounded-2xl hover:border-green-500 hover:text-green-800 dark:hover:border-green-500 dark:hover:text-green-300 transition-all font-bold text-stone-600 dark:text-stone-300 shadow-sm"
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
                onSpeak={handleSpeak}
                onVideoGen={handleVideoGeneration}
                onMoreInfo={handleSend}
                onCheckNearbyPrice={(fert) => {
                  if (setActiveTab) {
                    setActiveTab('mandi');
                  }
                  handleSend(`Check authorized dealer market rates and APMC price for ${fert} in ${profile.district || profile.location || 'Karnataka'}`);
                }}
                getYouTubeEmbedUrl={getYouTubeEmbedUrl}
              />

              {/* Inject Chat Ad after every 3 messages if available */}
              {index > 0 && index % 3 === 0 && activeAds.filter(ad => ad.position === 'chat').length > 0 && (
                (() => {
                  const chatAds = activeAds.filter(ad => ad.position === 'chat');
                  const adIndex = Math.floor(index / 3) % chatAds.length;
                  const ad = chatAds[adIndex];
                  return (
                    <motion.a
                      key={`ad-${ad.id}-${index}`}
                      href={ad.linkUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      initial={{ opacity: 0, scale: 0.95 }}
                      animate={{ opacity: 1, scale: 1 }}
                      className="mx-auto w-full max-w-lg p-6 bg-white border border-stone-100 rounded-[32px] shadow-xl flex flex-col gap-4 group hover:border-green-500 transition-all"
                    >
                      <div className="relative h-48 w-full overflow-hidden rounded-2xl shadow-inner bg-stone-100">
                        <img 
                          src={ad.imageUrl} 
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" 
                          alt={ad.title}
                        />
                        <div className="absolute top-3 left-3">
                          <span className="px-3 py-1 bg-black/60 backdrop-blur-md text-white text-[10px] font-black uppercase tracking-widest rounded-full">
                            Sponsored
                          </span>
                        </div>
                      </div>
                      <div className="flex items-center justify-between">
                        <div>
                          <h4 className="text-lg font-black text-stone-900">{ad.title}</h4>
                          <p className="text-sm text-stone-500 font-medium">Recommended for you</p>
                        </div>
                        <div className="px-4 py-2 bg-green-700 text-white rounded-xl font-bold text-sm shadow-lg group-hover:bg-green-800 transition-colors">
                          View Offer
                        </div>
                      </div>
                    </motion.a>
                  );
                })()
              )}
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

      {/* Bottom Ad Banner */}
      {activeAds.filter(ad => ad.position === 'bottom').map(ad => (
        <motion.a
          key={ad.id}
          href={ad.linkUrl}
          target="_blank"
          rel="noopener noreferrer"
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="mb-4 block w-full h-20 rounded-2xl overflow-hidden shadow-lg border border-stone-100 relative group bg-stone-100"
        >
          <img 
            src={ad.imageUrl} 
            className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-110" 
            alt={ad.title}
          />
          <div className="absolute inset-0 bg-linear-to-t from-black/60 to-transparent flex items-center px-6">
            <span className="text-white font-bold text-sm">
              {ad.title}
            </span>
          </div>
        </motion.a>
      ))}

      {/* Bottom Navigation tabs rendered ABOVE the search bar to prevent overlapping */}
      <div className="w-full pb-3 pt-2 shrink-0">
        <BottomNavigation 
          activeTab={activeTab} 
          setActiveTab={setActiveTab} 
          onChatReset={onChatReset} 
        />
      </div>

      <div className="relative mt-auto pt-1">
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
                  } catch (err) {
                    console.error('Image compression failed, falling back to direct read:', err);
                    const reader = new FileReader();
                    reader.onloadend = () => setSelectedImage(reader.result as string);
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
                placeholder="Ask your agricultural guru..."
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
      {/* Video Generation UI Overlay */}
      <AnimatePresence>
        {generatingVideo && (
          <motion.div 
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.9 }}
            className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-stone-900/90 backdrop-blur-md"
          >
            <div className="bg-white rounded-[40px] p-8 max-w-sm w-full text-center space-y-6 shadow-2xl">
              <div className="w-20 h-20 bg-green-100 rounded-full flex items-center justify-center mx-auto">
                <VideoCameraIcon className="w-10 h-10 text-green-600 animate-pulse" />
              </div>
              <div>
                <h3 className="text-2xl font-black text-stone-900">Generating AI Video...</h3>
                <p className="text-stone-500 font-medium mt-2">Visualizing the steps with realistic AI animation.</p>
              </div>
              <div className="w-full h-2 bg-stone-100 rounded-full overflow-hidden">
                <motion.div 
                  initial={{ width: 0 }}
                  animate={{ width: "100%" }}
                  transition={{ duration: 5, ease: "linear" }}
                  className="h-full bg-green-600"
                />
              </div>
              <button 
                onClick={() => setGeneratingVideo(false)}
                className="w-full py-4 bg-stone-900 text-white rounded-2xl font-black uppercase tracking-widest text-xs"
              >
                Cancel Generation
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default ChatInterface;
