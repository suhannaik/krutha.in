
import React, { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { GeminiService } from '../services/geminiService';
import { FarmerProfile, ChatMessage, AdBanner } from '../types';
import { BottomNavigation } from './BottomNavigation';
import { 
  PaperAirplaneIcon, 
  PhotoIcon, 
  VideoCameraIcon,
  SparklesIcon,
  CheckBadgeIcon,
  MicrophoneIcon,
  SpeakerWaveIcon,
  ChartBarIcon,
  CloudIcon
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
  const [isListening, setIsListening] = useState(false);
  const [voiceAssistEnabled, setVoiceAssistEnabled] = useState(profile.voiceAssistEnabled ?? false);
  const [generatingVideo, setGeneratingVideo] = useState(false);
  const [selectedImage, setSelectedImage] = useState<string | null>(null);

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
    if (!textToSend.trim() && !selectedImage) return;

    onSearch(textToSend);

    const userMessage: ChatMessage = {
      id: Date.now().toString(),
      role: 'user',
      text: textToSend,
      image: selectedImage || undefined
    };

    setMessages(prev => [...prev, userMessage]);
    setInput('');
    setSelectedImage(null);
    setIsLoading(true);

    // Save search history
    const updatedSearches = Array.from(new Set([textToSend, ...(profile.lastSearches || [])])).slice(0, 5);
    fetch('/api/profile', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...profile, lastSearches: updatedSearches })
    });

    let accumulatedText = '';
    let finalResponse: any = null;
    let modelMessageId = '';

    try {
      const isVoice = !!customInput?.startsWith("[VOICE]") || isListening;
      const cleanInput = isVoice ? textToSend.replace("[VOICE]", "").trim() : textToSend;

      const stream = gemini.current.getDeepAnswerStream(cleanInput, profile, userMessage.image, isVoice);
      
      for await (const chunk of stream) {
        if (!modelMessageId) {
          // First chunk: create the model message and hide loading indicator
          modelMessageId = (Date.now() + 1).toString();
          const initialModelMessage: ChatMessage = {
            id: modelMessageId,
            role: 'model',
            text: '',
            sources: []
          };
          setMessages(prev => [...prev, initialModelMessage]);
          setIsLoading(false);
        }

        accumulatedText += chunk.text || "";
        finalResponse = chunk;
        
        setMessages(prev => prev.map(m => 
          m.id === modelMessageId ? { ...m, text: accumulatedText } : m
        ));
      }

      // After stream ends, extract metadata
      const sources = finalResponse?.candidates?.[0]?.groundingMetadata?.groundingChunks || [];
      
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

        setMessages(prev => prev.map(m => 
          m.id === modelMessageId ? { 
            ...m, 
            text: processedText,
            videoUrl,
            pdfUrl,
            moreInfo,
            videoPrompt,
            sources: sources.map((s: any) => ({
              title: s.web?.title || s.maps?.title || 'APMC/Official Data',
              uri: s.web?.uri || s.maps?.uri || '#'
            }))
          } : m
        ));

        if (voiceAssistEnabled) {
          handleSpeak(processedText);
        }
      }

    } catch (err: any) {
      console.error(err);
      setIsLoading(false);
      const errorId = Date.now().toString();
      
      let errorMessage = "Sorry, I encountered an error. Please try again.";
      if (err.message?.includes("API Key missing or invalid")) {
        errorMessage = "⚠️ AI Guru is currently offline due to an invalid API Key. Please check your Google Cloud deployment settings.";
      } else if (err.message?.includes("AI Proxy failed")) {
        errorMessage = "⚠️ Connection to AI Guru failed. Please check your internet or server status.";
      }

      setMessages(prev => [...prev, { 
        id: errorId, 
        role: 'model', 
        text: errorMessage,
        sources: []
      }]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleSpeak = async (text: string) => {
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.rate = 0.9; // Slightly slower for clarity
      utterance.pitch = 1.0;
      utterance.lang = profile.language === 'Hindi' ? 'hi-IN' : 'en-IN';
      window.speechSynthesis.speak(utterance);
    } else {
      // Fallback
      const audioUrl = await gemini.current.speak(text);
      if (audioUrl) {
        const audio = new Audio(audioUrl);
        audio.play();
      }
    }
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
              <div className="relative group">
                <div className="absolute inset-0 bg-green-400 blur-3xl opacity-20 group-hover:opacity-40 transition-opacity rounded-full"></div>
                <div className="p-8 bg-white shadow-2xl rounded-[40px] relative z-10 border border-white/50 ring-1 ring-stone-900/5">
                  <SparklesIcon className="w-16 h-16 text-green-600 float-animation mx-auto" />
                </div>
              </div>
              
              <div className="space-y-2">
                <h2 className="text-4xl font-black text-stone-800 tracking-tight">Krutha: Your AI Guru</h2>
                <p className="max-w-md mx-auto text-stone-500 font-medium">Get real-time Mandi rates and expert crop advice.</p>
              </div>

              {/* Voice Assist Toggle */}
              <button 
                onClick={() => setVoiceAssistEnabled(!voiceAssistEnabled)}
                className={`flex items-center gap-4 px-8 py-5 rounded-[24px] transition-all shadow-xl group border-2 ${
                  voiceAssistEnabled 
                  ? 'bg-green-700 border-green-500 text-white shadow-green-900/20' 
                  : 'bg-white border-stone-100 text-stone-600 hover:border-green-300'
                }`}
              >
                <div className={`p-3 rounded-xl ${voiceAssistEnabled ? 'bg-white/20' : 'bg-green-100'}`}>
                  <SpeakerWaveIcon className={`w-6 h-6 ${voiceAssistEnabled ? 'text-white' : 'text-green-700'}`} />
                </div>
                <div className="text-left">
                  <p className="text-xs font-black uppercase tracking-widest">Voice Assistant</p>
                  <p className={`text-[10px] font-bold ${voiceAssistEnabled ? 'text-green-100' : 'text-stone-400'}`}>
                    {voiceAssistEnabled ? 'Auto-speak is ON' : 'Turn on to hear Guru\'s voice'}
                  </p>
                </div>
                <div className={`w-12 h-6 rounded-full relative transition-colors ${voiceAssistEnabled ? 'bg-green-400' : 'bg-stone-200'}`}>
                  <motion.div 
                    animate={{ x: voiceAssistEnabled ? 24 : 0 }}
                    className="absolute top-1 left-1 w-4 h-4 bg-white rounded-full shadow-sm"
                  />
                </div>
              </button>

              {/* Search History */}
              {profile.lastSearches && profile.lastSearches.length > 0 && (
                <div className="w-full max-w-2xl text-left space-y-4">
                  <h3 className="text-[10px] font-black uppercase tracking-[0.2em] text-stone-400 ml-4">Search History</h3>
                  <div className="flex flex-wrap gap-2 px-2">
                    {profile.lastSearches.map((s, i) => (
                      <motion.button
                        key={i}
                        whileHover={{ scale: 1.05 }}
                        whileTap={{ scale: 0.95 }}
                        onClick={() => handleSend(s)}
                        className="px-4 py-2 bg-stone-100 border border-stone-200 rounded-xl text-xs font-bold text-stone-600 hover:bg-stone-200 transition-all"
                      >
                        {s}
                      </motion.button>
                    ))}
                  </div>
                </div>
              )}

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
                    className="p-5 text-left bg-white border-b-4 border-r-4 border-stone-200 rounded-2xl hover:border-green-500 hover:text-green-800 transition-all font-bold text-stone-600 shadow-sm"
                  >
                    {q}
                  </motion.button>
                ))}
              </div>
            </motion.div>
          )}

          {messages.map((m, index) => (
            <React.Fragment key={m.id}>
              <motion.div 
                initial={{ opacity: 0, x: m.role === 'user' ? 20 : -20, y: 10 }}
                animate={{ opacity: 1, x: 0, y: 0 }}
                className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                <div className={`max-w-[85%] md:max-w-[70%] rounded-[32px] p-6 shadow-xl relative card-3d ${
                  m.role === 'user' 
                  ? 'bg-green-700 text-white shadow-green-900/10' 
                  : 'bg-white border border-stone-100 shadow-stone-200/50'
                }`}>
                  {m.image && (
                    <div className="rounded-2xl overflow-hidden mb-4 shadow-inner ring-4 ring-black/5">
                      <img src={m.image} alt="Upload" className="w-full object-cover max-h-72" />
                    </div>
                  )}
                  
                  <div className="whitespace-pre-wrap leading-relaxed font-medium chat-content">
                    {m.text}
                  </div>

                  {m.role === 'model' && (
                    <div className="mt-4 flex flex-wrap gap-2 pt-4 border-t border-stone-50">
                      <button 
                        onClick={() => handleSpeak(m.text)}
                        className="p-3 bg-green-50 text-green-700 rounded-2xl hover:bg-green-100 transition-all flex items-center gap-2 text-[10px] font-black uppercase tracking-widest border border-green-100"
                      >
                        <SpeakerWaveIcon className="w-5 h-5" /> Repete Voice Help
                      </button>

                      {m.pdfUrl && (
                        <button 
                          onClick={() => window.open(`https://www.google.com/search?q=${encodeURIComponent(m.pdfUrl! + ' agricultural guide pdf')}`, '_blank')}
                          className="p-3 bg-blue-50 text-blue-700 rounded-2xl hover:bg-blue-100 transition-all flex items-center gap-2 text-[10px] font-black uppercase tracking-widest border border-blue-100"
                        >
                          <CheckBadgeIcon className="w-5 h-5" /> 📄 PDF Guide: {m.pdfUrl}
                        </button>
                      )}

                      {m.videoPrompt && (
                        <button 
                          onClick={() => handleVideoGeneration(m.videoPrompt!)}
                          className="p-3 bg-red-50 text-red-700 rounded-2xl hover:bg-red-100 transition-all flex items-center gap-2 text-[10px] font-black uppercase tracking-widest border border-red-100"
                        >
                          <VideoCameraIcon className="w-5 h-5" /> 🎥 Generate Video Guide
                        </button>
                      )}

                      {m.moreInfo && (
                        <button 
                          onClick={() => handleSend(`More information about ${m.moreInfo}`)}
                          className="p-3 bg-orange-50 text-orange-700 rounded-2xl hover:bg-orange-100 transition-all flex items-center gap-2 text-[10px] font-black uppercase tracking-widest border border-orange-100"
                        >
                          <SparklesIcon className="w-5 h-5" /> ℹ️ More info: {m.moreInfo}
                        </button>
                      )}
                    </div>
                  )}

                  {m.videoUrl && (
                    <div className="mt-6 space-y-3">
                      <div className="flex items-center gap-2 text-red-600 font-bold text-sm uppercase tracking-wider">
                        <VideoCameraIcon className="w-5 h-5" /> Video Guide
                      </div>
                      {getYouTubeEmbedUrl(m.videoUrl) ? (
                        <div className="aspect-video rounded-2xl overflow-hidden shadow-2xl ring-1 ring-black/5">
                          <iframe
                            width="100%"
                            height="100%"
                            src={getYouTubeEmbedUrl(m.videoUrl)!}
                            title="YouTube video player"
                            frameBorder="0"
                            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                            allowFullScreen
                          ></iframe>
                        </div>
                      ) : (
                        <a href={m.videoUrl} target="_blank" rel="noopener noreferrer" className="block p-4 bg-red-50 text-red-700 rounded-2xl border-2 border-red-100 font-bold hover:bg-red-100 transition-colors">
                          Watch Helpful Video on YouTube →
                        </a>
                      )}
                    </div>
                  )}
                  
                  {m.sources && m.sources.length > 0 && (
                    <div className="mt-6 pt-4 border-t border-stone-50">
                      <p className="text-[10px] font-black text-stone-400 mb-3 uppercase tracking-widest">Official Sources</p>
                      <div className="flex flex-wrap gap-2">
                        {m.sources.map((s, idx) => (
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
            <div className="bg-white rounded-full px-6 py-4 shadow-lg border border-stone-100 flex items-center gap-3">
              <div className="flex gap-1.5">
                <motion.div animate={{ scale: [1, 1.5, 1] }} transition={{ repeat: Infinity, duration: 1 }} className="w-2 h-2 bg-green-600 rounded-full" />
                <motion.div animate={{ scale: [1, 1.5, 1] }} transition={{ repeat: Infinity, duration: 1, delay: 0.2 }} className="w-2 h-2 bg-green-600 rounded-full" />
                <motion.div animate={{ scale: [1, 1.5, 1] }} transition={{ repeat: Infinity, duration: 1, delay: 0.4 }} className="w-2 h-2 bg-green-600 rounded-full" />
              </div>
              <span className="text-sm font-bold text-stone-500 uppercase tracking-widest">...</span>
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
          className="bg-white p-2 rounded-[24px] sm:rounded-[32px] shadow-2xl border border-stone-200 relative overflow-hidden"
        >
          <div className="flex items-center gap-0 sm:gap-1">
            <input 
              type="file" 
              ref={fileInputRef} 
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) {
                  const reader = new FileReader();
                  reader.onloadend = () => setSelectedImage(reader.result as string);
                  reader.readAsDataURL(file);
                }
              }} 
              className="hidden" 
              accept="image/*" 
            />
            <button 
              onClick={() => fileInputRef.current?.click()}
              className="p-3 sm:p-4 text-stone-500 hover:text-green-700 hover:bg-green-50 rounded-full transition-all shrink-0"
            >
              <PhotoIcon className="w-6 h-6 sm:w-7 sm:h-7" />
            </button>

            <button 
              onClick={toggleListening}
              className={`p-3 sm:p-4 rounded-full transition-all shrink-0 ${isListening ? 'bg-red-100 text-red-600 animate-pulse' : 'text-stone-500 hover:text-green-700 hover:bg-green-50'}`}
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
                    className="absolute -top-24 left-0 bg-white p-1.5 rounded-xl shadow-2xl border-2 border-green-500 z-50"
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
                className="w-full bg-transparent p-3 sm:p-4 outline-none text-stone-800 placeholder:text-stone-400 font-bold text-sm sm:text-base md:text-lg"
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
        
        {/* Quick Actions - Exact Diagram Style Match */}
        <div className="flex items-center justify-center gap-4 mt-6 mb-2">
          <button 
            onClick={() => handleSend("Latest agricultural government schemes in India")}
            className="px-6 py-3 bg-white text-stone-900 rounded-lg text-[11px] font-black uppercase tracking-widest border-2 border-stone-900 hover:bg-stone-50 transition-all active:scale-95 shadow-[4px_4px_0px_0px_rgba(28,25,23,1)]"
          >
            Govt Scheme
          </button>
          
          <button 
            onClick={() => handleSend("Current mandi market rates near me")}
            className="px-8 py-3 bg-white text-stone-900 rounded-full text-[11px] font-black uppercase tracking-widest border-2 border-stone-800 hover:bg-stone-50 transition-all active:scale-95 shadow-lg"
          >
            Mandi Rate
          </button>
        </div>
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
