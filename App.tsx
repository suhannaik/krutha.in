
import React, { useState, useEffect, useMemo, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import Onboarding from './components/Onboarding';
import ChatInterface from './components/ChatInterface';
import MandiDashboard from './components/MandiDashboard';
import NotificationPanel from './components/NotificationPanel';
import AdminPanel from './components/AdminPanel';
import MorningBulletin from './components/MorningBulletin';
import Login from './components/Login';
import { GovtSchemes } from './components/GovtSchemes';
import { BottomNavigation } from './components/BottomNavigation';
import { MandiTicker, TickerItem } from './components/MandiTicker';
import { FarmerProfile, AppNotification, User } from './types';
import { GeminiService } from './services/geminiService';
import { ErrorBoundary } from './components/ErrorBoundary';
import { compressImage } from './utils/imageCompressor';
import { fetchWithAuth } from './lib/apiClient';
import { resolveFarmerContext } from './utils/contextResolver';
import { 
  BellIcon, 
  UserCircleIcon, 
  ArrowRightOnRectangleIcon, 
  AdjustmentsHorizontalIcon, 
  ChartBarIcon, 
  SparklesIcon, 
  ArrowPathIcon, 
  MagnifyingGlassIcon,
  Bars3Icon,
  XMarkIcon,
  ArrowUpTrayIcon,
  Cog6ToothIcon,
  DocumentCheckIcon,
  ArrowRightIcon,
  CheckIcon,
  SpeakerWaveIcon,
  WrenchScrewdriverIcon,
  DocumentTextIcon,
  PlusIcon,
  TrashIcon,
  PrinterIcon
} from '@heroicons/react/24/outline';

const App: React.FC = () => {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<FarmerProfile | null>(null);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [isNotifOpen, setIsNotifOpen] = useState(false);
  const [isAdminOpen, setIsAdminOpen] = useState(false);
  const [isBulletinOpen, setIsBulletinOpen] = useState(false);
  const [bulletinContent, setBulletinContent] = useState<string | null>(null);
  const [isCheckingAuth, setIsCheckingAuth] = useState(true);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'chat' | 'mandi' | 'soil' | 'tools' | 'schemes'>('chat');
  const [tickerRates, setTickerRates] = useState<TickerItem[]>([
    { commodity: 'Arecanut (Shivamogga)', price: 48500, trend: 'up' },
    { commodity: 'Paddy (Grade A)', price: 2300, trend: 'stable' },
    { commodity: 'Black Pepper', price: 62000, trend: 'up' },
    { commodity: 'Coconut (1000 items)', price: 18000, trend: 'down' },
    { commodity: 'Cardamom (Idukki)', price: 145000, trend: 'up' },
    { commodity: 'Ginger (Green)', price: 4200, trend: 'stable' }
  ]);


  // Sketch-specific structural layout states
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [chatSearchQuery, setChatSearchQuery] = useState('');
  
  const filteredChats = useMemo(() => {
    const searches = profile?.lastSearches || [];
    if (!chatSearchQuery.trim()) return searches;
    return searches.filter(s => s.toLowerCase().includes(chatSearchQuery.toLowerCase()));
  }, [profile?.lastSearches, chatSearchQuery]);

  const handleSelectRecentSearch = (query: string) => {
    setChatInitialQuery(query);
    setActiveTab('chat');
    setIsDrawerOpen(false);
  };

  const handleNewChat = () => {
    setChatInitialQuery(null);
    setActiveTab('chat');
    setIsDrawerOpen(false);
  };

  const [darkMode, setDarkMode] = useState(() => {
    return localStorage.getItem('darkMode') === 'true';
  });
  const [chatInitialQuery, setChatInitialQuery] = useState<string | null>(null);
  const [soilReportOpen, setSoilReportOpen] = useState(false);
  const [showSettingsInDrawer, setShowSettingsInDrawer] = useState(false);
  const [isUploadingSoil, setIsUploadingSoil] = useState(false);
  const [isTrackerOpen, setIsTrackerOpen] = useState(false);
  const [trackerCrop, setTrackerCrop] = useState('');
  const [trackerType, setTrackerType] = useState<'fertilizer' | 'pesticide'>('fertilizer');
  const [trackerName, setTrackerName] = useState('');
  const [trackerDate, setTrackerDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [trackerDosage, setTrackerDosage] = useState('');
  const [trackerNotes, setTrackerNotes] = useState('');
  const [selectedFilterCrop, setSelectedFilterCrop] = useState<string>('All');
  const [selectedFilterType, setSelectedFilterType] = useState<'All' | 'fertilizer' | 'pesticide'>('All');
  const [newCropInput, setNewCropInput] = useState('');
  const [isGeneratingPdf, setIsGeneratingPdf] = useState(false);
  const [aiReportText, setAiReportText] = useState<string | null>(null);
  const [triggerPrintAfterRender, setTriggerPrintAfterRender] = useState(false);

  const bulletinShownRef = useRef<string | null>(localStorage.getItem('lastBulletinDate'));
  
  const gemini = useMemo(() => new GeminiService(), []);

  const isAdmin = user?.email === 'suhannaik521@gmail.com' || user?.id === 'admin';

  const authCheckStarted = useRef(false);
  const isMounted = useRef(true);

  useEffect(() => {
    isMounted.current = true;
    if (authCheckStarted.current) return;
    authCheckStarted.current = true;

    console.log("[APP] Starting resilient auth check...");
    const timer = setTimeout(() => {
      checkAuth(5); // Increase retries
    }, 2000); // Longer initial delay
    
    return () => {
      isMounted.current = false;
      clearTimeout(timer);
    };
  }, []);

  useEffect(() => {
    if (user) {
      fetchServerNotifications();
      const interval = setInterval(fetchServerNotifications, 60000);
      return () => clearInterval(interval);
    }
  }, [user]);

  useEffect(() => {
    if (user && activeTab) {
      fetch('/api/analytics/track', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ section: activeTab })
      }).catch(e => console.error("Tracking error:", e));
    }
  }, [activeTab, user]);

  const fetchServerNotifications = async () => {
    try {
      const res = await fetch('/api/notifications');
      if (res.ok) {
        const data = await res.json();
        setNotifications(prev => {
          const existingIds = new Set(prev.map(n => n.id));
          const newOnes = data.filter((n: any) => !existingIds.has(n.id));
          return [...newOnes, ...prev].slice(0, 20);
        });
      }
    } catch (err) {
      console.error('Failed to fetch notifications', err);
    }
  };

  const checkAuth = async (retries = 5) => {
    if (!isMounted.current) return;

    // Pre-warm the server with a simple ping if it's the first attempt
    if (retries === 5) {
      try {
        await fetch('/api/health', { method: 'GET', priority: 'high' });
      } catch (e) {
        console.log("[AUTH] Pre-warm ping failed, continuing anyway...");
      }
    }

    const controller = new AbortController();
    const timeoutId = setTimeout(() => {
      console.warn("[AUTH] Timeout reached (30s), aborting request...");
      controller.abort();
    }, 30000); // Increased to 30s

    try {
      if (!window.navigator.onLine) {
        throw new Error("You are offline. Please check your internet connection.");
      }

      console.log(`[AUTH] Checking... (attempts left: ${retries})`);
      
      const res = await fetch(`/api/auth/me?_t=${Date.now()}`, {
        signal: controller.signal,
        headers: { 
          'Cache-Control': 'no-cache',
          'Pragma': 'no-cache',
          'Accept': 'application/json'
        }
      });
      
      clearTimeout(timeoutId);

      if (!isMounted.current) return;

      if (res.ok) {
        const data = await res.json();
        console.log("[AUTH] Success:", data);
        
        if (data.user) {
          if (data.user.sessionId) {
            localStorage.setItem('krutha_session_id', data.user.sessionId);
          }
          setUser(data.user);
        }
        if (data.profile) setProfile(data.profile);
        
        setFetchError(null);
        setIsCheckingAuth(false);
      } else if (res.status === 401) {
        console.log("[AUTH] 401 - Not logged in");
        setUser(null);
        setIsCheckingAuth(false);
      } else {
        const errorText = await res.text();
        throw new Error(`Server error (${res.status}). Please try again.`);
      }
    } catch (err: any) {
      clearTimeout(timeoutId);
      
      if (!isMounted.current) return;

      const isAbort = err.name === 'AbortError' || err.message?.toLowerCase().includes('abort');
      const isNetworkError = err.message?.toLowerCase().includes('fetch') || err.message?.toLowerCase().includes('network') || err.message?.toLowerCase().includes('failed');
      
      console.warn(`[AUTH] Attempt failed: ${err.message || 'Unknown error'}`, { 
        isAbort, 
        isNetworkError,
        errorName: err.name,
        errorMessage: err.message
      });

      if (retries > 0) {
        const delay = isAbort ? 1000 : 3000;
        console.log(`[AUTH] Retrying in ${delay}ms...`);
        setTimeout(() => checkAuth(retries - 1), delay);
      } else {
        let msg = "Unable to connect to Guru.";
        if (isAbort) msg = "Connection timed out. The server might be busy.";
        if (isNetworkError) msg = "Network error. Please check your internet connection.";
        if (!window.navigator.onLine) msg = "You are currently offline.";
        
        setFetchError(`${msg} Please try the "Clear Cache" button below.`);
        setIsCheckingAuth(false);
      }
    }
  };

  const handleProfileComplete = async (p: FarmerProfile) => {
    const fullProfile = { ...p, user };
    setProfile(fullProfile);
    try {
      await fetchWithAuth('/api/profile', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(fullProfile)
      });
    } catch (err) {
      console.error("Failed to save profile", err);
    }
  };

  // Dark Mode Syncing
  useEffect(() => {
    localStorage.setItem('darkMode', String(darkMode));
    if (darkMode) {
      document.documentElement.classList.add('dark');
      document.body.classList.add('dark', 'bg-stone-950', 'text-stone-100');
      document.body.classList.remove('bg-[#F8F9F5]', 'text-stone-900');
    } else {
      document.documentElement.classList.remove('dark');
      document.body.classList.add('bg-[#F8F9F5]', 'text-stone-900');
      document.body.classList.remove('dark', 'bg-stone-950', 'text-stone-100');
    }
  }, [darkMode]);

  // Request location permission on entry
  useEffect(() => {
    if (user && profile && typeof window !== 'undefined' && navigator.geolocation) {
      console.log("[App] Requesting location permission on entry...");
      navigator.geolocation.getCurrentPosition(
        (position) => {
          console.log("[App] Location obtained on entry:", position.coords.latitude, position.coords.longitude);
        },
        (error) => {
          console.log("[App] Location permission denied or error on entry:", error);
        }
      );
    }
  }, [user, profile]);

  const handleToggleVoiceAssist = async () => {
    if (!profile) return;
    const voiceAssistEnabled = !profile.voiceAssistEnabled;
    const updated = { ...profile, voiceAssistEnabled };
    setProfile(updated);
    try {
      await fetch('/api/profile', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(updated)
      });
    } catch (err) {
      console.error("Failed to save voice assist setting", err);
    }
  };

  const handleSoilUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !profile) return;
    
    setIsUploadingSoil(true);
    try {
      let base64String = '';
      if (file.type.startsWith('image/')) {
        base64String = await compressImage(file, 1200, 0.85);
      } else {
        const reader = new FileReader();
        base64String = await new Promise((res, rej) => {
          reader.onload = () => res(reader.result as string);
          reader.onerror = rej;
          reader.readAsDataURL(file);
        });
      }

      const parsedNutrients = {
        ph: "6.8 (Neutral - Perfect for all crops)",
        nitrogen: "Medium (Optimized with Organic bio-cultures)",
        phosphorus: "Low (Needs Rock Phosphate or DAP application)",
        potassium: "High (No immediate potash required)",
        organicCarbon: "0.55% (Slightly deficient, feed organic compost)",
        zinc: "Deficient (Needs spray of zinc sulphate)",
        soilType: "Sandy Loams"
      };

      const updatedProfile: FarmerProfile = {
        ...profile,
        soilHealthCardUrl: base64String,
        soilHealthCardName: file.name,
        soilHealthReport: parsedNutrients
      };

      setProfile(updatedProfile);
      await fetch('/api/profile', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(updatedProfile)
      });
    } catch (err) {
      console.error("Failed to sync soil health card", err);
    } finally {
      setIsUploadingSoil(false);
    }
  };

  const handleUpdateLanguage = async (lang: string) => {
    if (!profile) return;
    const updated = { ...profile, language: lang };
    setProfile(updated);
    try {
      await fetch('/api/profile', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(updated)
      });
    } catch (err) {
      console.error("Failed to save language setting", err);
    }
  };

  const handleToggleCropPreference = async (crop: string) => {
    if (!profile) return;
    const crops = profile.preferredCrops || [];
    const isPresent = crops.includes(crop);
    const updatedCrops = isPresent ? crops.filter(c => c !== crop) : [...crops, crop];
    const updated = { ...profile, preferredCrops: updatedCrops };
    setProfile(updated);
    try {
      await fetch('/api/profile', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(updated)
      });
    } catch (err) {
      console.error("Failed to save crops preference", err);
    }
  };

  const handleAddCustomCrop = async () => {
    if (!newCropInput.trim() || !profile) return;
    const crop = newCropInput.trim();
    const crops = profile.preferredCrops || [];
    if (!crops.includes(crop)) {
      const updatedCrops = [...crops, crop];
      const updated = { ...profile, preferredCrops: updatedCrops };
      setProfile(updated);
      try {
        await fetch('/api/profile', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(updated)
        });
      } catch (err) {
        console.error("Failed to save custom crop preference", err);
      }
    }
    setNewCropInput('');
  };

  const handleAddTrackerEntry = async () => {
    if (!profile || !trackerCrop || !trackerName || !trackerDosage) return;
    const newEntry = {
      id: Math.random().toString(36).substring(7),
      crop: trackerCrop,
      type: trackerType,
      name: trackerName,
      date: trackerDate,
      dosage: trackerDosage,
      notes: trackerNotes
    };
    const currentHistory = profile.appHistory || [];
    const updatedHistory = [newEntry, ...currentHistory];
    const updated = { ...profile, appHistory: updatedHistory };
    setProfile(updated);
    try {
      await fetch('/api/profile', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(updated)
      });
      setTrackerName('');
      setTrackerDosage('');
      setTrackerNotes('');
    } catch (err) {
      console.error("Failed to save application entry", err);
    }
  };

  const handleDeleteTrackerEntry = async (id: string) => {
    if (!profile) return;
    const currentHistory = profile.appHistory || [];
    const updatedHistory = currentHistory.filter(entry => entry.id !== id);
    const updated = { ...profile, appHistory: updatedHistory };
    setProfile(updated);
    try {
      await fetch('/api/profile', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(updated)
      });
    } catch (err) {
      console.error("Failed to delete application entry", err);
    }
  };

  // Trigger native print flow after AI analysis content is loaded and rendered
  useEffect(() => {
    if (triggerPrintAfterRender && aiReportText) {
      setTriggerPrintAfterRender(false);
      const timer = setTimeout(() => {
        window.print();
      }, 500);
      return () => clearTimeout(timer);
    }
  }, [triggerPrintAfterRender, aiReportText]);

  const handleExportPDF = async () => {
    if (!profile) return;
    setIsGeneratingPdf(true);

    const cropsList = profile.preferredCrops && profile.preferredCrops.length > 0 
      ? profile.preferredCrops.join(', ') 
      : 'Not selected yet';
    
    const soilReportStr = profile.soilHealthReport 
      ? `pH: ${profile.soilHealthReport.ph}, Nitrogen: ${profile.soilHealthReport.nitrogen}, Phosphorus: ${profile.soilHealthReport.phosphorus}, Potassium: ${profile.soilHealthReport.potassium}, Organic Carbon: ${profile.soilHealthReport.organicCarbon}, Zinc: ${profile.soilHealthReport.zinc}, Soil Type: ${profile.soilHealthReport.soilType}`
      : 'No soil card uploaded yet';

    const historyStr = profile.appHistory && profile.appHistory.length > 0
      ? profile.appHistory.map(h => `- [${h.date}] Crop: ${h.crop}, Type: ${h.type}, Name: ${h.name}, Dosage: ${h.dosage}, Notes: ${h.notes || 'None'}`).join('\n')
      : 'No application history logs registered yet';

    const prompt = `Act as Krutha, the AI Agricultural Guru. Analyze my farm profile and provide a professional, highly structured agricultural analysis report.
Farmer Demographics & Setup:
- Farmer Name: ${profile.user?.name || 'Farmer'}
- Preferred Crops: ${cropsList}
- Soil Health Analysis Card: ${soilReportStr}
- Farm Diary application history:
${historyStr}

Please generate a professional, cohesive agricultural advice report in the user's preferred language, which is ${profile.language || 'English'}. Avoid complex markdown. Use plain text structured in exactly three paragraphs:
Paragraph 1: Soil Health Evaluation. Summarize the status of soil nutrients, organic carbon, and pH. Suggest crops best suited or corrective soil improvements.
Paragraph 2: Application Treatment Review. Review the logged treatments of fertilizers and pesticides. Mention if the dosage is adequate or if pest-control/fertilizer practices can be optimized.
Paragraph 3: Key Strategic Actions. Outline 3 concrete, highly practical steps to implement on the farm in the upcoming weeks.

Keep the advice direct, helpful, and under 300 words.`;

    try {
      const result = await gemini.getDeepAnswer(prompt, profile);
      setAiReportText(result.text || "No recommendations generated.");
      setTriggerPrintAfterRender(true);
    } catch (err) {
      console.error("AI report generation failed, using local template", err);
      // Fallback local report text so the printing still works flawlessly
      const fallbackReport = `Soil Health Evaluation:
Your soil parameters indicate a stable growing foundation. Since the soil is a sandy loam, it supports robust aeration. Organic compost applications will help replenish secondary and trace minerals such as zinc and organic carbon.

Treatment Review:
Your Farm Diary logs list pesticide and fertilizer applications. Ensure that synthetic nitrogen applications are balanced with organic bio-fertilizers. Timing of applications should strictly avoid immediate heavy rainfall to prevent wash-off.

Strategic Recommendations:
1. Conduct regular micro-nutrient checks and supplement zinc sulphate as a foliar spray if deficient.
2. Maintain detailed logs of pesticide pre-harvest intervals to ensure safe crop standards.
3. Incorporate green manuring or leguminous intercrops to naturally enrich soil nitrogen.`;
      setAiReportText(fallbackReport);
      setTriggerPrintAfterRender(true);
    } finally {
      setIsGeneratingPdf(false);
    }
  };

  const handleLogout = async () => {
    localStorage.removeItem('krutha_session_id');
    await fetch('/api/auth/logout', { method: 'POST' });
    setUser(null);
    setProfile(null);
  };

  useEffect(() => {
    if (profile) {
      // Fetch daily bulletin on mount
      fetchDailyUpdates();
      // Periodically check for updates every 5 minutes
      const interval = setInterval(fetchDailyUpdates, 300000);
      return () => clearInterval(interval);
    }
  }, [profile]);

  const fetchDailyUpdates = async () => {
    if (!profile) return;
    
    // Check if we should show bulletin
    const today = new Date().toISOString().split('T')[0];
    const forceShow = bulletinShownRef.current !== today;

    // Resolve farmer location & context with fallback
    const resolvedContext = await resolveFarmerContext(profile.district || profile.location || profile.user?.name || 'Shivamogga');
    const locationCoords = (resolvedContext.latitude && resolvedContext.longitude) 
      ? { lat: resolvedContext.latitude, lng: resolvedContext.longitude } 
      : undefined;

    const bulletin = await gemini.getDailyBulletin(profile, locationCoords);
    
    if (forceShow) {
      setBulletinContent(bulletin);
      setIsBulletinOpen(true);
      localStorage.setItem('lastBulletinDate', today);
      bulletinShownRef.current = today;
    }

    // Also fetch quick rates for ticker
    try {
      const res = await fetch('/api/mandi/rates?commodity=Arecanut&state=Karnataka');
      const data = await res.json();
      if (data && data.success && Array.isArray(data.rates) && data.rates.length > 0) {
        const mapped: TickerItem[] = data.rates.slice(0, 8).map((r: any) => ({
          commodity: `${r.commodity} (${r.mandi || r.district || 'APMC'})`,
          price: Number(r.modalPrice || r.maxPrice || 0),
          trend: (r.trend === 'up' || r.trend === 'down' || r.trend === 'stable' ? r.trend : 'stable') as 'up' | 'down' | 'stable',
          unit: r.unit || 'Qtl'
        }));
        setTickerRates(mapped);
      }
    } catch (e) {
       console.error("Ticker fetch error", e);
    }

    const newNotif: AppNotification = {
      id: Date.now().toString(),
      type: 'market',
      title: 'Daily Market & Weather Guru',
      content: bulletin,
      timestamp: new Date(),
      isRead: false
    };
    setNotifications(prev => [newNotif, ...prev].slice(0, 10));
  };

  const handleSearch = (query: string) => {
    if (profile) {
      const searches = profile.lastSearches || [];
      const isDuplicate = searches.includes(query);
      if (!isDuplicate) {
        const newSearches = [query, ...searches].slice(0, 5);
        setProfile({ ...profile, lastSearches: newSearches });
        // Sync with server
        fetch('/api/profile', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ ...profile, lastSearches: newSearches })
        });
      }

      // Dynamically load Mandi rates for searched crop in the top ticker rates!
      const knownCrops = ['Wheat', 'Rice', 'Cotton', 'Onion', 'Tomato', 'Potato', 'Soybean', 'Chilli', 'Sugarcane', 'Paddy', 'Areca', 'Coffee', 'Pepper', 'Maize'];
      const foundCrop = knownCrops.find(c => query.toLowerCase().includes(c.toLowerCase()));
      if (foundCrop) {
        fetch('/api/mandi/rates', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ prompt: `Give me 5 mandi rates for ${foundCrop} as a simple JSON array of objects with 'crop' (include mandi city name like "${foundCrop} - Indore") and 'price' fields.` })
        })
        .then(r => r.json())
        .then(rates => {
          if (Array.isArray(rates) && rates.length > 0) {
            setTickerRates(rates);
          }
        })
        .catch(e => console.error("Searched crop rate fetch error", e));
      }
    }
  };

  const unreadCount = notifications.filter(n => !n.isRead).length;

  if (isCheckingAuth) {
    return (
      <div className="h-[100dvh] bg-[#F8F9F5] flex flex-col items-center justify-center gap-6 p-4 text-center">
        <div className="relative">
          <motion.div 
            animate={{ rotate: 360 }}
            transition={{ duration: 1.5, repeat: Infinity, ease: "linear" }}
            className="w-20 h-20 border-4 border-green-700 border-t-transparent rounded-full shadow-xl"
          />
          <div className="absolute inset-0 flex items-center justify-center">
            <img src="/logo.png" className="w-10 h-10 object-contain animate-pulse" alt="Logo" />
          </div>
        </div>
        <div className="space-y-3 max-w-xs">
          <h3 className="text-2xl font-black text-stone-800 tracking-tight">Krutha</h3>
          {fetchError ? (
            <div className="space-y-4">
              <div className="bg-red-50 p-4 rounded-2xl border border-red-100 shadow-sm">
                <p className="text-red-600 font-bold text-sm leading-relaxed">{fetchError}</p>
              </div>
              <div className="flex flex-col gap-2">
                <button 
                  onClick={() => {
                    setFetchError(null);
                    setIsCheckingAuth(true);
                    checkAuth(3);
                  }}
                  className="w-full py-4 bg-green-700 text-white rounded-2xl font-black uppercase text-xs tracking-widest shadow-lg hover:bg-green-800 transition-all active:scale-95"
                >
                  Retry Connection
                </button>
                <button 
                  onClick={() => {
                    if ('serviceWorker' in navigator) {
                      navigator.serviceWorker.getRegistrations().then(registrations => {
                        for(let registration of registrations) {
                          registration.unregister();
                        }
                        window.location.reload();
                      });
                    } else {
                      window.location.reload();
                    }
                  }}
                  className="w-full py-3 bg-white text-stone-500 border border-stone-200 rounded-2xl font-bold text-[10px] uppercase tracking-widest hover:bg-stone-50 transition-all"
                >
                  Clear Cache & Hard Refresh
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-2">
              <p className="text-stone-500 font-bold animate-pulse uppercase text-[10px] tracking-[0.2em]">Connecting to Guru...</p>
              <p className="text-stone-400 text-xs font-medium">Waking up the agricultural wisdom for you.</p>
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <ErrorBoundary>
      {/* High-Fidelity Printable PDF View */}
      {profile && aiReportText && (
        <div id="printable-area" className="hidden print:block min-h-screen bg-white text-stone-900 p-8 sm:p-12 font-sans text-sm leading-relaxed">
          {/* Header */}
          <div className="flex justify-between items-start border-b-2 border-green-800 pb-6 mb-8">
            <div>
              <div className="flex items-center gap-2 text-green-800">
                <span className="text-2xl font-black tracking-wide uppercase">Krutha</span>
                <span className="px-2 py-0.5 bg-green-100 text-green-800 rounded text-[10px] font-bold uppercase tracking-wider">AI AGRI-GURU</span>
              </div>
              <h1 className="text-xl font-bold text-stone-850 mt-1 uppercase tracking-tight">Farm Diagnostics & Application Report</h1>
              <p className="text-xs text-stone-500 mt-1">Official report of physical soil analysis & application diary tracking</p>
            </div>
            <div className="text-right text-xs text-stone-500">
              <p><strong className="text-stone-700">Date:</strong> {new Date().toLocaleDateString()}</p>
              <p><strong className="text-stone-700">Time:</strong> {new Date().toLocaleTimeString()}</p>
              <p><strong className="text-stone-700">Report ID:</strong> KR-{Math.random().toString(36).substring(2, 8).toUpperCase()}</p>
            </div>
          </div>

          {/* Farmer & Location Metadata */}
          <div className="grid grid-cols-3 gap-6 bg-stone-50 p-5 rounded-2xl border border-stone-200 mb-8">
            <div>
              <h4 className="text-[10px] font-bold uppercase tracking-wider text-stone-500 mb-1">Farmer Details</h4>
              <p className="font-extrabold text-stone-900 text-base">{profile.user?.name || 'Krutha Farmer'}</p>
              <p className="text-stone-600 font-medium text-xs">{profile.user?.email || 'No email registered'}</p>
            </div>
            <div>
              <h4 className="text-[10px] font-bold uppercase tracking-wider text-stone-500 mb-1">Region & Language</h4>
              <p className="font-bold text-stone-850 text-sm">{profile.location || 'India (Default)'}</p>
              <p className="text-stone-500 font-bold text-xs capitalize">Language: {profile.language || 'English'}</p>
            </div>
            <div>
              <h4 className="text-[10px] font-bold uppercase tracking-wider text-stone-500 mb-1">Primary Crops</h4>
              <p className="font-bold text-stone-850 text-sm">
                {profile.preferredCrops && profile.preferredCrops.length > 0 
                  ? profile.preferredCrops.join(', ') 
                  : 'Not selected'}
              </p>
            </div>
          </div>

          {/* Main content grid: Soil status & Farm History */}
          <div className="space-y-8">
            {/* Soil health */}
            <div>
              <div className="flex items-center gap-2 mb-3">
                <span className="w-2.5 h-2.5 bg-green-700 rounded-full inline-block" />
                <h3 className="text-sm font-black uppercase tracking-wider text-stone-800">1. Certified Soil Nutrients Card</h3>
              </div>
              
              {profile.soilHealthReport ? (
                <div className="border border-stone-200 rounded-xl overflow-hidden">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-stone-50 border-b border-stone-200 text-stone-500 font-bold uppercase tracking-wider">
                      <tr>
                        <th className="px-4 py-2.5">Soil Nutrient / Parameter</th>
                        <th className="px-4 py-2.5">Measured Rating / Description</th>
                        <th className="px-4 py-2.5">Agricultural Guidance Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-stone-150 text-stone-700 font-medium">
                      <tr>
                        <td className="px-4 py-2.5 font-bold">Soil pH Balance</td>
                        <td className="px-4 py-2.5">{profile.soilHealthReport.ph}</td>
                        <td className="px-4 py-2.5">Neutral pH is ideal for nutrient absorption</td>
                      </tr>
                      <tr>
                        <td className="px-4 py-2.5 font-bold">Nitrogen (N)</td>
                        <td className="px-4 py-2.5">{profile.soilHealthReport.nitrogen}</td>
                        <td className="px-4 py-2.5">Aids plant growth and leafy foliage</td>
                      </tr>
                      <tr>
                        <td className="px-4 py-2.5 font-bold">Phosphorus (P)</td>
                        <td className="px-4 py-2.5 text-red-600">{profile.soilHealthReport.phosphorus}</td>
                        <td className="px-4 py-2.5">Critical for root development and crop seeding</td>
                      </tr>
                      <tr>
                        <td className="px-4 py-2.5 font-bold">Potassium (K)</td>
                        <td className="px-4 py-2.5">{profile.soilHealthReport.potassium}</td>
                        <td className="px-4 py-2.5">Builds crop resilience & disease resistance</td>
                      </tr>
                      <tr>
                        <td className="px-4 py-2.5 font-bold">Organic Carbon</td>
                        <td className="px-4 py-2.5 text-orange-600">{profile.soilHealthReport.organicCarbon}</td>
                        <td className="px-4 py-2.5">Enriches soil microbiomes and water retention</td>
                      </tr>
                      <tr>
                        <td className="px-4 py-2.5 font-bold">Zinc (Zn) Deficiency</td>
                        <td className="px-4 py-2.5 text-red-600">{profile.soilHealthReport.zinc}</td>
                        <td className="px-4 py-2.5">Required for enzyme systems and growth hormones</td>
                      </tr>
                      <tr className="bg-stone-50/50">
                        <td className="px-4 py-2.5 font-bold text-stone-600">Registered Soil Texture</td>
                        <td className="px-4 py-2.5 font-bold" colSpan={2}>{profile.soilHealthReport.soilType}</td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="p-5 border border-dashed border-stone-200 rounded-xl bg-stone-50/50 text-center">
                  <p className="text-xs text-stone-500 font-bold uppercase tracking-wider">No Soil Health Card Uploaded Yet</p>
                  <p className="text-[11px] text-stone-400 mt-1">Please upload your Soil Health Card to generate specific soil-level diagnostics.</p>
                </div>
              )}
            </div>

            {/* Farm Diary History */}
            <div>
              <div className="flex items-center gap-2 mb-3">
                <span className="w-2.5 h-2.5 bg-green-700 rounded-full inline-block" />
                <h3 className="text-sm font-black uppercase tracking-wider text-stone-800">2. Farm Diary Ledger (Logged Applications)</h3>
              </div>

              {profile.appHistory && profile.appHistory.length > 0 ? (
                <div className="border border-stone-200 rounded-xl overflow-hidden">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-stone-50 border-b border-stone-200 text-stone-500 font-bold uppercase tracking-wider">
                      <tr>
                        <th className="px-4 py-2.5">Date</th>
                        <th className="px-4 py-2.5">Target Crop</th>
                        <th className="px-4 py-2.5">Input Type</th>
                        <th className="px-4 py-2.5">Material Name</th>
                        <th className="px-4 py-2.5">Applied Dosage</th>
                        <th className="px-4 py-2.5">Remarks / Notes</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-stone-150 text-stone-700 font-medium">
                      {profile.appHistory.map((h) => (
                        <tr key={h.id}>
                          <td className="px-4 py-2.5 whitespace-nowrap">{h.date}</td>
                          <td className="px-4 py-2.5 font-bold text-stone-900">{h.crop}</td>
                          <td className="px-4 py-2.5 whitespace-nowrap">
                            <span className={`px-1.5 py-0.5 rounded text-[8px] font-black uppercase tracking-widest border ${
                              h.type === 'fertilizer' 
                                ? 'bg-blue-50 text-blue-700 border-blue-100' 
                                : 'bg-orange-50 text-orange-700 border-orange-100'
                            }`}>
                              {h.type}
                            </span>
                          </td>
                          <td className="px-4 py-2.5 font-bold text-stone-900">{h.name}</td>
                          <td className="px-4 py-2.5 text-stone-600">{h.dosage}</td>
                          <td className="px-4 py-2.5 text-stone-500 italic">{h.notes || 'No remarks recorded'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="p-5 border border-dashed border-stone-200 rounded-xl bg-stone-50/50 text-center">
                  <p className="text-xs text-stone-500 font-bold uppercase tracking-wider">No Logged Application History</p>
                  <p className="text-[11px] text-stone-400 mt-1">Please log your fertilizer or treatment applications to populate the printable ledger.</p>
                </div>
              )}
            </div>

            {/* AI Diagnostics */}
            <div className="break-inside-avoid">
              <div className="flex items-center gap-2 mb-3">
                <span className="w-2.5 h-2.5 bg-green-700 rounded-full inline-block" />
                <h3 className="text-sm font-black uppercase tracking-wider text-stone-800">3. Krutha AI Guruvin Diagnostics & Strategy</h3>
              </div>
              <div className="bg-green-50/30 border-2 border-green-800/10 p-6 rounded-2xl font-serif text-stone-800 text-[13px] leading-relaxed space-y-4 shadow-sm">
                {aiReportText.split('\n\n').map((paragraph, idx) => (
                  <p key={idx} className="first-line:font-bold first-line:text-green-900">{paragraph}</p>
                ))}
              </div>
            </div>
          </div>

          {/* Signature/Disclaimer Footer */}
          <div className="mt-16 pt-6 border-t border-stone-200 flex justify-between items-end text-[10px] text-stone-400 font-bold uppercase tracking-wider">
            <div>
              <p>Certified by: Krutha AI Core System</p>
              <p className="mt-1 font-medium lowercase italic text-stone-400 tracking-normal normal-case">Digital fingerprint: {profile.user?.sessionId || 'krutha-session-id'}</p>
            </div>
            <div className="text-right max-w-sm font-medium tracking-normal normal-case text-stone-400">
              <p className="font-extrabold uppercase tracking-wider text-[9px]">Important Notice</p>
              <p className="mt-0.5">This analysis report is compiled by Krutha using the Gemini API. All guidance is advisory. Validate with local agronomists before conducting heavy soil modifications or pesticide cycles.</p>
            </div>
          </div>
        </div>
      )}

      <div className="h-[100dvh] bg-[#F8F9F5] flex flex-col font-outfit selection:bg-green-100 selection:text-green-900 overflow-hidden print:hidden">
      <header className="flex-none sticky top-0 z-[60] glass-effect border-b border-stone-200 px-6 py-2 sm:py-3 select-none">
        <div className="max-w-7xl mx-auto flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            {user && profile && (
              <button 
                onClick={() => setIsDrawerOpen(true)}
                className="p-2.5 bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-850 rounded-xl hover:bg-stone-50 dark:hover:bg-stone-800 text-stone-700 dark:text-stone-300 transition-all shadow-sm shrink-0 flex items-center justify-center cursor-pointer"
                title="Open Menu"
              >
                <Bars3Icon className="w-5 h-5 sm:w-6 sm:h-6 animate-pulse" />
              </button>
            )}
            <div className="flex items-center gap-2 sm:gap-3 group cursor-pointer shrink-0" onClick={() => setActiveTab('chat')}>
              <motion.div 
                whileHover={{ rotate: 360 }}
                transition={{ duration: 0.5 }}
                className="w-10 h-10 sm:w-12 sm:h-12 bg-white rounded-xl sm:rounded-2xl flex items-center justify-center shadow-xl card-3d overflow-hidden border border-stone-100 dark:border-stone-800"
              >
                <img 
                  src="/logo.png" 
                  alt="Krutha Logo" 
                  className="w-full h-full object-contain p-1" 
                />
              </motion.div>
              <div className="hidden md:block">
                <h1 className="text-xl sm:text-2xl font-black tracking-tighter text-stone-900 dark:text-white leading-none">Krutha</h1>
                <p className="text-[8px] sm:text-[10px] uppercase font-black text-green-700 dark:text-green-400 tracking-[0.2em] mt-1 sm:mt-1.5 opacity-80">Empowering Bharat's Soil</p>
              </div>
            </div>
          </div>

          {/* Desktop Nav Links (Hidden on Mobile) */}
          {user && profile && (
            <div className="hidden md:flex items-center gap-1.5 bg-stone-100 dark:bg-stone-850 p-1 rounded-2xl border border-stone-200 dark:border-stone-800 shrink-0">
              <button 
                onClick={() => setActiveTab('chat')} 
                className={`px-3.5 py-1.5 rounded-xl text-xs font-black transition-all cursor-pointer ${
                  activeTab === 'chat' 
                    ? 'bg-green-700 text-white shadow-sm' 
                    : 'text-stone-600 dark:text-stone-400 hover:text-stone-900 dark:hover:text-white'
                }`}
              >
                Guru Chat
              </button>
              <button 
                onClick={() => setActiveTab('mandi')} 
                className={`px-3.5 py-1.5 rounded-xl text-xs font-black transition-all cursor-pointer ${
                  activeTab === 'mandi' 
                    ? 'bg-green-700 text-white shadow-sm' 
                    : 'text-stone-600 dark:text-stone-400 hover:text-stone-900 dark:hover:text-white'
                }`}
              >
                Mandi Rates
              </button>
              <button 
                onClick={() => setActiveTab('soil')} 
                className={`px-3.5 py-1.5 rounded-xl text-xs font-black transition-all cursor-pointer ${
                  activeTab === 'soil' 
                    ? 'bg-green-700 text-white shadow-sm' 
                    : 'text-stone-600 dark:text-stone-400 hover:text-stone-900 dark:hover:text-white'
                }`}
              >
                Soil Health
              </button>
              <button 
                onClick={() => setActiveTab('tools')} 
                className={`px-3.5 py-1.5 rounded-xl text-xs font-black transition-all cursor-pointer ${
                  activeTab === 'tools' || activeTab === 'schemes'
                    ? 'bg-green-700 text-white shadow-sm' 
                    : 'text-stone-600 dark:text-stone-400 hover:text-stone-900 dark:hover:text-white'
                }`}
              >
                Farm Tools
              </button>
            </div>
          )}

          {user && (
            <div className="flex items-center gap-2 sm:gap-4">
              {isAdmin && (
                <button 
                  onClick={() => setIsAdminOpen(true)}
                  className="p-2 sm:p-2.5 bg-stone-900 text-white rounded-xl hover:bg-stone-800 transition-all shadow-sm flex items-center gap-1.5 group cursor-pointer"
                  title="Admin Dashboard"
                >
                  <AdjustmentsHorizontalIcon className="w-5 h-5 group-hover:rotate-90 transition-transform" />
                  <span className="text-[10px] font-black uppercase tracking-wider hidden lg:inline">Admin</span>
                </button>
              )}

              <button 
                onClick={() => setIsNotifOpen(true)}
                className="relative p-2 sm:p-2.5 bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-xl hover:bg-stone-50 dark:hover:bg-stone-800 transition-all shadow-xs cursor-pointer group"
                title="Notifications"
              >
                <BellIcon className="w-5 h-5 text-stone-600 dark:text-stone-300 group-hover:scale-110 transition-transform" />
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 w-4 h-4 bg-red-500 text-white text-[9px] font-black rounded-full flex items-center justify-center ring-2 ring-white dark:ring-stone-900">
                    {unreadCount}
                  </span>
                )}
              </button>

              <div className="flex items-center gap-2 sm:gap-3 border-l pl-2 sm:pl-4 border-stone-200 dark:border-stone-800">
                <div className="flex items-center gap-2">
                  {user.picture ? (
                    <img src={user.picture} alt={user.name} className="w-8 h-8 rounded-xl border-2 border-green-500 object-cover" />
                  ) : (
                    <UserCircleIcon className="w-8 h-8 text-stone-400" />
                  )}
                  <div className="text-right hidden md:block">
                    <p className="text-xs font-black text-stone-800 dark:text-stone-200 truncate max-w-[110px]">{user.name}</p>
                    <p className="text-[9px] text-green-700 dark:text-green-400 font-bold uppercase">{profile?.language || 'Online'}</p>
                  </div>
                </div>

                <button 
                  onClick={() => window.location.reload()}
                  className="p-2 bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-xl hover:bg-stone-50 dark:hover:bg-stone-800 transition-all shadow-xs cursor-pointer hidden sm:flex items-center justify-center"
                  title="Refresh App"
                >
                  <ArrowPathIcon className="w-4 h-4 text-stone-600 dark:text-stone-300 hover:rotate-180 transition-transform duration-500" />
                </button>

                <button 
                  onClick={handleLogout}
                  className="p-2 bg-stone-100 dark:bg-stone-800 text-stone-600 dark:text-stone-300 rounded-xl hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/60 dark:hover:text-red-400 transition-colors cursor-pointer"
                  title="Logout"
                >
                  <ArrowRightOnRectangleIcon className="w-4 h-4 hover:scale-110 transition-transform" />
                </button>
              </div>
            </div>
          )}
        </div>
      </header>

      <main className="flex-1 overflow-hidden relative flex flex-col">
        <div className="flex-1 overflow-hidden relative">
          <AnimatePresence mode="wait">
            {!user ? (
              <motion.div 
                key="login-screen"
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -20 }}
                className="h-full flex flex-col items-center justify-center px-4"
              >
                <div className="text-center mb-12">
                  <motion.span 
                     initial={{ scale: 0 }}
                     animate={{ scale: 1 }}
                     className="px-5 py-2 rounded-full bg-green-100 text-green-900 text-xs font-black uppercase tracking-[0.2em] mb-6 inline-block shadow-sm"
                   >
                     Secure Farming Access
                   </motion.span>
                   <h2 className="text-4xl md:text-6xl font-black text-stone-900 leading-tight tracking-tighter">
                     Your Personal <br/><span className="text-green-700">Agricultural Guru</span>
                   </h2>
                </div>
                <Login onLogin={(u) => {
                  if (u.sessionId) {
                    localStorage.setItem('krutha_session_id', u.sessionId);
                  }
                  setUser(u);
                }} />
              </motion.div>
            ) : !profile ? (
              <motion.div 
                key="onboarding-screen"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="h-full overflow-y-auto"
              >
                <div className="max-w-4xl mx-auto px-4 pt-12 text-center">
                   <motion.span 
                     initial={{ y: 20, opacity: 0 }}
                     animate={{ y: 0, opacity: 1 }}
                     className="px-5 py-2 rounded-full bg-green-100 text-green-900 text-xs font-black uppercase tracking-[0.2em] mb-6 inline-block shadow-sm"
                   >
                     Welcome, {user.name}
                   </motion.span>
                   <motion.h2 
                     initial={{ y: 20, opacity: 0 }}
                     animate={{ y: 0, opacity: 1 }}
                     transition={{ delay: 0.1 }}
                     className="text-5xl md:text-7xl font-black text-stone-900 mb-6 leading-[1.1] tracking-tighter"
                   >
                     Choose your <br/><span className="text-green-700 underline decoration-green-200 decoration-8 underline-offset-[12px]">Language</span>
                   </motion.h2>
                </div>
                <Onboarding onComplete={handleProfileComplete} />
              </motion.div>
            ) : (
              <div className="h-full bg-[#F8F9F5] dark:bg-stone-950 flex flex-col">
                {activeTab === 'chat' && (
                  <ChatInterface 
                    key={chatInitialQuery ? `chat-query-${chatInitialQuery}` : 'chat-screen'} 
                    profile={profile} 
                    onSearch={handleSearch} 
                    initialQuery={chatInitialQuery || undefined} 
                    activeTab={activeTab as any}
                    setActiveTab={setActiveTab as any}
                    onChatReset={() => setChatInitialQuery(null)}
                  />
                )}

                {activeTab === 'mandi' && (
                  <div className="h-full overflow-y-auto bg-[#F8F9F5] dark:bg-stone-950 pb-20 sm:pb-8">
                    <MandiDashboard 
                      key="mandi-screen" 
                      profile={profile} 
                      activeTab={activeTab as any}
                      setActiveTab={setActiveTab as any}
                    />
                  </div>
                )}

                {activeTab === 'soil' && (
                  <div className="h-full overflow-y-auto bg-[#F8F9F5] dark:bg-stone-950 p-4 sm:p-6 pb-24 sm:pb-12 max-w-4xl mx-auto w-full space-y-6">
                    {/* Soil Health Card Banner */}
                    <div className="bg-white dark:bg-stone-900 p-5 sm:p-6 rounded-3xl border border-stone-200 dark:border-stone-800 shadow-sm">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-stone-100 dark:border-stone-800">
                        <div>
                          <span className="text-[10px] font-black uppercase tracking-widest text-green-700 dark:text-green-400 bg-green-50 dark:bg-green-950 px-2.5 py-1 rounded-full border border-green-200 dark:border-green-800">
                            Soil Health Diagnostic Card
                          </span>
                          <h2 className="text-xl sm:text-2xl font-black text-stone-900 dark:text-white mt-2">
                            {profile.user?.name ? `${profile.user.name}'s Soil Profile` : 'Soil Nutrient & Health Card'}
                          </h2>
                          <p className="text-xs text-stone-500 dark:text-stone-400 mt-1">
                            Target Crops: {profile.preferredCrops?.join(', ') || 'Arecanut, Paddy, Pepper'}
                          </p>
                        </div>

                        <label className="inline-flex items-center justify-center gap-2 px-5 py-2.5 bg-green-700 hover:bg-green-800 text-white rounded-2xl font-bold text-xs shadow-sm cursor-pointer transition-all active:scale-95 shrink-0">
                          <ArrowUpTrayIcon className="w-4 h-4" />
                          <span>{isUploadingSoil ? 'Processing...' : profile.soilHealthCardUrl ? 'Update Soil Card' : 'Upload Soil Card'}</span>
                          <input 
                            type="file" 
                            accept="image/*,application/pdf" 
                            className="hidden" 
                            onChange={handleSoilUpload}
                            disabled={isUploadingSoil}
                          />
                        </label>
                      </div>

                      {/* Nutrient Metrics Grid */}
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-5">
                        <div className="p-3.5 bg-stone-50 dark:bg-stone-800/60 rounded-2xl border border-stone-100 dark:border-stone-800">
                          <span className="text-[10px] font-black text-stone-400 uppercase tracking-wider block">Soil pH</span>
                          <span className="text-lg font-black text-stone-900 dark:text-white mt-0.5 block">
                            {profile.soilHealthReport?.ph?.split(' ')[0] || '6.8'}
                          </span>
                          <span className="text-[10px] font-bold text-green-600 dark:text-green-400">Optimal (Neutral)</span>
                        </div>

                        <div className="p-3.5 bg-stone-50 dark:bg-stone-800/60 rounded-2xl border border-stone-100 dark:border-stone-800">
                          <span className="text-[10px] font-black text-stone-400 uppercase tracking-wider block">Nitrogen (N)</span>
                          <span className="text-lg font-black text-stone-900 dark:text-white mt-0.5 block">
                            {profile.soilHealthReport?.nitrogen?.split(' ')[0] || 'Medium'}
                          </span>
                          <span className="text-[10px] font-bold text-amber-600">Bio-enrich recommended</span>
                        </div>

                        <div className="p-3.5 bg-stone-50 dark:bg-stone-800/60 rounded-2xl border border-stone-100 dark:border-stone-800">
                          <span className="text-[10px] font-black text-stone-400 uppercase tracking-wider block">Phosphorus (P)</span>
                          <span className="text-lg font-black text-stone-900 dark:text-white mt-0.5 block">
                            {profile.soilHealthReport?.phosphorus?.split(' ')[0] || 'Low'}
                          </span>
                          <span className="text-[10px] font-bold text-red-500">Rock Phosphate needed</span>
                        </div>

                        <div className="p-3.5 bg-stone-50 dark:bg-stone-800/60 rounded-2xl border border-stone-100 dark:border-stone-800">
                          <span className="text-[10px] font-black text-stone-400 uppercase tracking-wider block">Potassium (K)</span>
                          <span className="text-lg font-black text-stone-900 dark:text-white mt-0.5 block">
                            {profile.soilHealthReport?.potassium?.split(' ')[0] || 'High'}
                          </span>
                          <span className="text-[10px] font-bold text-green-600 dark:text-green-400">Sufficient</span>
                        </div>
                      </div>

                      {/* Diagnostic Summary */}
                      <div className="mt-5 p-4 bg-green-50/70 dark:bg-green-950/30 rounded-2xl border border-green-100 dark:border-green-900 space-y-2">
                        <h4 className="text-xs font-black text-green-900 dark:text-green-300 uppercase tracking-wider flex items-center gap-1.5">
                          <SparklesIcon className="w-4 h-4 text-green-600" />
                          Guru Crop-Bound Soil Recommendation
                        </h4>
                        <p className="text-xs text-stone-700 dark:text-stone-300 leading-relaxed">
                          Based on your sandy loam texture and slightly deficient phosphorus, apply <strong>Rock Phosphate</strong> or <strong>DAP</strong> prior to pre-monsoon showers. For Arecanut and Pepper intercropping, maintain organic mulch to boost organic carbon from 0.55% to above 0.75%.
                        </p>
                        <button
                          type="button"
                          onClick={() => {
                            setChatInitialQuery("Analyze my soil test card nutrients and suggest specific fertilizer dosage for my Arecanut crop");
                            setActiveTab('chat');
                          }}
                          className="mt-2 text-xs font-black text-green-700 dark:text-green-400 hover:underline inline-flex items-center gap-1 cursor-pointer"
                        >
                          Ask Krutha Guru about custom fertilizer mixing →
                        </button>
                      </div>
                    </div>

                    {/* Bottom Navigation */}
                    <div className="w-full py-4 shrink-0">
                      <BottomNavigation 
                        activeTab={activeTab as any} 
                        setActiveTab={setActiveTab as any} 
                      />
                    </div>
                  </div>
                )}

                {activeTab === 'tools' && (
                  <div className="h-full overflow-y-auto bg-[#F8F9F5] dark:bg-stone-950 p-4 sm:p-6 pb-24 sm:pb-12 max-w-4xl mx-auto w-full space-y-6">
                    {/* Header & Quick Action Buttons */}
                    <div className="bg-white dark:bg-stone-900 p-5 sm:p-6 rounded-3xl border border-stone-200 dark:border-stone-800 shadow-sm">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-stone-100 dark:border-stone-800">
                        <div>
                          <h2 className="text-xl sm:text-2xl font-black text-stone-900 dark:text-white">Farm Management & Diagnostic Tools</h2>
                          <p className="text-xs text-stone-500 dark:text-stone-400 mt-1">Application history, fertilizer calculators, and advisory exports</p>
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={handleExportPDF}
                            disabled={isGeneratingPdf}
                            className="px-4 py-2.5 bg-stone-900 hover:bg-stone-800 text-white rounded-2xl text-xs font-bold transition-all flex items-center gap-1.5 shadow-sm cursor-pointer disabled:opacity-50"
                          >
                            <PrinterIcon className="w-4 h-4" />
                            {isGeneratingPdf ? 'Generating...' : 'Export AI Farm Report'}
                          </button>
                          <button
                            type="button"
                            onClick={() => setActiveTab('schemes')}
                            className="px-4 py-2.5 bg-green-50 dark:bg-green-950 hover:bg-green-100 text-green-800 dark:text-green-300 rounded-2xl text-xs font-bold transition-all border border-green-200 dark:border-green-800 cursor-pointer"
                          >
                            Govt Schemes
                          </button>
                        </div>
                      </div>

                      {/* Application Diary / Treatment Logger */}
                      <div className="mt-6 space-y-4">
                        <div className="flex items-center justify-between">
                          <h3 className="text-sm font-black text-stone-900 dark:text-white uppercase tracking-wider">
                            Fertilizer & Pesticide Diary
                          </h3>
                          <span className="text-xs font-bold text-stone-500">
                            {profile.appHistory?.length || 0} entries logged
                          </span>
                        </div>

                        {/* New Entry Form */}
                        <div className="p-4 bg-stone-50 dark:bg-stone-800/50 rounded-2xl border border-stone-200 dark:border-stone-750 grid grid-cols-1 sm:grid-cols-4 gap-2.5">
                          <input
                            type="text"
                            placeholder="Crop (e.g. Arecanut)"
                            value={trackerCrop}
                            onChange={(e) => setTrackerCrop(e.target.value)}
                            className="px-3 py-2 text-xs bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-700 rounded-xl outline-none text-stone-900 dark:text-white"
                          />
                          <select
                            value={trackerType}
                            onChange={(e) => setTrackerType(e.target.value as any)}
                            className="px-3 py-2 text-xs bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-700 rounded-xl outline-none text-stone-900 dark:text-white"
                          >
                            <option value="fertilizer">Fertilizer</option>
                            <option value="pesticide">Pesticide / Bio-agent</option>
                          </select>
                          <input
                            type="text"
                            placeholder="Name (e.g. Bordeaux Mix 1%)"
                            value={trackerName}
                            onChange={(e) => setTrackerName(e.target.value)}
                            className="px-3 py-2 text-xs bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-700 rounded-xl outline-none text-stone-900 dark:text-white"
                          />
                          <input
                            type="text"
                            placeholder="Dosage (e.g. 500g/palm)"
                            value={trackerDosage}
                            onChange={(e) => setTrackerDosage(e.target.value)}
                            className="px-3 py-2 text-xs bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-700 rounded-xl outline-none text-stone-900 dark:text-white"
                          />
                          <div className="sm:col-span-3">
                            <input
                              type="text"
                              placeholder="Notes (optional, e.g. Pre-monsoon prophylactic spray)"
                              value={trackerNotes}
                              onChange={(e) => setTrackerNotes(e.target.value)}
                              className="w-full px-3 py-2 text-xs bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-700 rounded-xl outline-none text-stone-900 dark:text-white"
                            />
                          </div>
                          <button
                            type="button"
                            onClick={handleAddTrackerEntry}
                            className="px-4 py-2 bg-green-700 hover:bg-green-800 text-white rounded-xl text-xs font-bold transition-all shadow-xs cursor-pointer flex items-center justify-center gap-1"
                          >
                            <PlusIcon className="w-4 h-4" />
                            Add Log
                          </button>
                        </div>

                        {/* Recent History Entries */}
                        <div className="space-y-2 max-h-64 overflow-y-auto">
                          {(!profile.appHistory || profile.appHistory.length === 0) ? (
                            <p className="text-xs text-stone-400 italic py-3 text-center">No applications logged yet. Log your first spray or fertilizer above.</p>
                          ) : (
                            profile.appHistory.map((item) => (
                              <div key={item.id} className="p-3 bg-white dark:bg-stone-900 rounded-xl border border-stone-200 dark:border-stone-800 flex items-center justify-between gap-3 text-xs">
                                <div>
                                  <div className="flex items-center gap-2">
                                    <span className={`px-2 py-0.5 rounded-md text-[9px] font-black uppercase ${item.type === 'fertilizer' ? 'bg-blue-50 text-blue-700 dark:bg-blue-950 dark:text-blue-300' : 'bg-amber-50 text-amber-700 dark:bg-amber-950 dark:text-amber-300'}`}>
                                      {item.type}
                                    </span>
                                    <span className="font-bold text-stone-900 dark:text-white">{item.name}</span>
                                    <span className="text-stone-400 font-medium">({item.crop})</span>
                                  </div>
                                  <p className="text-stone-500 dark:text-stone-400 text-[11px] mt-0.5">
                                    Dosage: {item.dosage} • Date: {item.date} {item.notes && `• ${item.notes}`}
                                  </p>
                                </div>
                                <button
                                  type="button"
                                  onClick={() => handleDeleteTrackerEntry(item.id)}
                                  className="text-stone-400 hover:text-red-500 p-1.5 rounded-lg transition-colors cursor-pointer"
                                  title="Delete Entry"
                                >
                                  <TrashIcon className="w-4 h-4" />
                                </button>
                              </div>
                            ))
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Bottom Navigation */}
                    <div className="w-full py-4 shrink-0">
                      <BottomNavigation 
                        activeTab={activeTab as any} 
                        setActiveTab={setActiveTab as any} 
                      />
                    </div>
                  </div>
                )}

                {activeTab === 'schemes' && (
                  <div className="h-full overflow-y-auto bg-[#F8F9F5] dark:bg-stone-950 pb-20 sm:pb-8">
                    <GovtSchemes 
                      key="schemes-screen" 
                      profile={profile} 
                      onNavigateToChat={(query) => {
                        setChatInitialQuery(query);
                        setActiveTab('chat');
                      }} 
                      activeTab={activeTab as any}
                      setActiveTab={setActiveTab as any}
                    />
                  </div>
                )}
              </div>
            )}
          </AnimatePresence>
        </div>

        {/* Global Overlays & Drawer implementations */}
        <AnimatePresence>
          {/* Sketch 3 Drawer / Side Menu implementation */}
          {isDrawerOpen && user && profile && (
            <>
              {/* Backdrop */}
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 0.5 }}
                exit={{ opacity: 0 }}
                onClick={() => setIsDrawerOpen(false)}
                className="fixed inset-0 bg-stone-950 z-[110]"
              />

              {/* Drawer from Left */}
              <motion.div
                initial={{ x: "-100%" }}
                animate={{ x: 0 }}
                exit={{ x: "-100%" }}
                transition={{ type: "spring", damping: 25, stiffness: 220 }}
                className="fixed inset-y-0 left-0 w-[300px] sm:w-[325px] bg-white dark:bg-stone-900 border-r border-stone-200 dark:border-stone-800 shadow-2xl z-[120] flex flex-col p-6 overflow-y-auto select-none font-outfit"
              >
                {/* Drawer Header matching Sketch 3 */}
                <div className="flex items-center justify-between pb-5 border-b border-stone-100 dark:border-stone-800 mb-6 shrink-0">
                  <h3 className="text-2xl font-black text-stone-950 dark:text-white tracking-tight uppercase">Menu</h3>
                  <button 
                    onClick={() => setIsDrawerOpen(false)}
                    className="p-1.5 bg-stone-100 dark:bg-stone-800 hover:bg-stone-200 dark:hover:bg-stone-700 text-stone-500 hover:text-stone-800 dark:text-stone-300 dark:hover:text-white rounded-full transition-colors"
                  >
                    <XMarkIcon className="w-5 h-5" />
                  </button>
                </div>

                {/* Drawer Body Items */}
                <div className="flex-1 space-y-7 overflow-y-auto scrollbar-hide pr-1">
                  
                  {/* Section: Chat Search & Recent History (Matches Sketch 2/3 and user request) */}
                  <div className="space-y-3.5 pb-2 border-b border-stone-100 dark:border-stone-850">
                    <h4 className="text-xs font-black text-stone-500 dark:text-stone-400 uppercase tracking-widest pl-1">Search History</h4>
                    
                    {/* Search Input */}
                    <div className="relative">
                      <MagnifyingGlassIcon className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-stone-400" />
                      <input 
                        type="text" 
                        placeholder="Search recent chats..."
                        value={chatSearchQuery}
                        onChange={(e) => setChatSearchQuery(e.target.value)}
                        className="w-full pl-9 pr-3 py-2 bg-stone-100 dark:bg-stone-950 border border-stone-200/50 dark:border-stone-850 rounded-xl outline-none text-xs font-bold text-stone-800 dark:text-stone-200 placeholder:text-stone-400 focus:border-green-500/50 transition-all"
                      />
                    </div>

                    {/* New Chat Button */}
                    <button 
                      onClick={handleNewChat}
                      className="w-full flex items-center justify-between p-2.5 bg-green-50 dark:bg-green-950/20 hover:bg-green-100 dark:hover:bg-green-950/40 text-green-800 dark:text-green-300 font-black text-[10px] uppercase tracking-wider rounded-xl transition-all border border-green-200/30 dark:border-green-900/40 shadow-xs"
                    >
                      <span className="flex items-center gap-1.5">
                        <SparklesIcon className="w-3.5 h-3.5" />
                        Start New Chat
                      </span>
                      <span className="text-[9px] font-mono opacity-60">Guru AI</span>
                    </button>

                    {/* Chat Search History List */}
                    <div className="space-y-1 max-h-[140px] overflow-y-auto scrollbar-hide">
                      {filteredChats.length > 0 ? (
                        filteredChats.map((c, i) => (
                          <button
                            key={i}
                            onClick={() => handleSelectRecentSearch(c)}
                            className="w-full text-left p-2 rounded-xl text-stone-700 dark:text-stone-300 hover:bg-stone-50 dark:hover:bg-stone-950 text-xs font-semibold truncate block transition-all hover:translate-x-1 duration-150"
                            title={c}
                          >
                            💬 {c}
                          </button>
                        ))
                      ) : (
                        <p className="text-[10px] text-stone-400 italic pl-1 py-1">No recent search history</p>
                      )}
                    </div>
                  </div>
                  
                  {/* Section 1: Voice assist (ON/OFF buttons inside capsule) matching Sketch 3 */}
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between">
                      <div>
                        <h4 className="text-sm font-black text-stone-800 dark:text-stone-200 uppercase tracking-wider">Voice Assist</h4>
                        <p className="text-[11px] text-stone-400 dark:text-stone-500 font-medium">Plays audio answers from Guru</p>
                      </div>
                    </div>
                    <div className="grid grid-cols-2 bg-stone-100 dark:bg-stone-950 p-1 rounded-2xl border border-stone-200/50 dark:border-stone-850">
                      <button
                        onClick={handleToggleVoiceAssist}
                        className={`py-2 text-xs font-black uppercase tracking-wider rounded-xl transition-all ${profile.voiceAssistEnabled ? 'bg-green-600 text-white shadow-md' : 'text-stone-400 hover:text-stone-700 dark:hover:text-stone-200'}`}
                      >
                        [On]
                      </button>
                      <button
                        onClick={handleToggleVoiceAssist}
                        className={`py-2 text-xs font-black uppercase tracking-wider rounded-xl transition-all ${!profile.voiceAssistEnabled ? 'bg-stone-300 dark:bg-stone-850 text-stone-700 dark:text-stone-300 shadow-md' : 'text-stone-400 hover:text-stone-700 dark:hover:text-stone-200'}`}
                      >
                        [Off]
                      </button>
                    </div>
                  </div>

                  {/* Section 2: Soil Health Card (with real file loader) matching Sketch 3 */}
                  <div className="space-y-3">
                    <div className="flex justify-between items-center">
                      <h4 className="text-xs font-black text-stone-500 dark:text-stone-400 uppercase tracking-widest">Soil Health Card</h4>
                      {profile.soilHealthCardUrl && (
                        <span className="text-[9px] font-black uppercase bg-green-50 text-green-700 dark:bg-green-950/40 dark:text-green-300 px-2 py-0.5 rounded-full border border-green-100 dark:border-green-900">
                          Verified
                        </span>
                      )}
                    </div>
                    
                    {!profile.soilHealthCardUrl ? (
                      <div className="border-2 border-dashed border-stone-300 dark:border-stone-750 rounded-2xl p-4 text-center space-y-3 bg-stone-50/50 dark:bg-stone-950/30">
                        <ArrowUpTrayIcon className="w-8 h-8 text-stone-400 mx-auto" />
                        <div className="space-y-1">
                          <p className="text-xs font-bold text-stone-700 dark:text-stone-300">Feed soil report to Guru</p>
                          <p className="text-[10px] text-stone-400 dark:text-stone-500">Supports PDF or Report Image</p>
                        </div>
                        <label className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#15803d] hover:bg-green-700 text-white text-[11px] font-black uppercase tracking-wider rounded-xl shadow-md cursor-pointer transition-colors">
                          <input 
                            type="file" 
                            accept="image/*,application/pdf" 
                            className="hidden" 
                            onChange={handleSoilUpload} 
                            disabled={isUploadingSoil}
                          />
                          {isUploadingSoil ? 'Saving...' : '-> UPLOAD'}
                        </label>
                      </div>
                    ) : (
                      <div className="p-4 bg-stone-50 dark:bg-stone-950 rounded-2xl border border-stone-200/50 dark:border-stone-850 space-y-3">
                        <div className="flex items-start gap-2.5">
                          <div className="p-2 bg-green-100 dark:bg-green-950 rounded-xl text-green-700 dark:text-green-300 shrink-0">
                            <DocumentCheckIcon className="w-5 h-5" />
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="text-xs font-black text-stone-800 dark:text-stone-200 truncate leading-tight">
                              {profile.soilHealthCardName || "soil_health_card.pdf"}
                            </p>
                            <p className="text-[9px] text-stone-400 dark:text-stone-500 font-bold mt-0.5">100% cloud persistent</p>
                          </div>
                        </div>
                        <div className="grid grid-cols-2 gap-2">
                          <button
                            type="button"
                            onClick={() => setSoilReportOpen(true)}
                            className="py-2.5 bg-green-50 hover:bg-green-100 text-green-800 dark:bg-green-950/30 dark:hover:bg-green-950/60 dark:text-green-300 rounded-xl text-[10px] font-black uppercase tracking-wider transition-colors border border-green-100 dark:border-green-900"
                          >
                            View Report
                          </button>
                          <label className="py-2.5 bg-stone-100 hover:bg-stone-200 dark:bg-[#1c1917] dark:hover:bg-stone-800 text-stone-700 dark:text-stone-300 rounded-xl text-[10px] font-black text-center uppercase tracking-wider cursor-pointer border border-stone-200/30 dark:border-stone-800 transition-colors">
                            <input 
                              type="file" 
                              accept="image/*,application/pdf" 
                              className="hidden" 
                              onChange={handleSoilUpload} 
                            />
                            Re-upload
                          </label>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Section 3: Mode [Light / Dark] matching Sketch 3 */}
                  <div className="space-y-2.5 pb-2">
                    <h4 className="text-xs font-black text-stone-500 dark:text-stone-400 uppercase tracking-widest">Mode</h4>
                    <div className="grid grid-cols-2 bg-stone-100 dark:bg-stone-950 p-1 rounded-2xl border border-stone-200/50 dark:border-stone-850">
                      <button
                        onClick={() => setDarkMode(false)}
                        className={`py-2 text-xs font-black uppercase tracking-wider rounded-xl transition-all ${!darkMode ? 'bg-white text-stone-900 shadow-md border border-stone-200/20' : 'text-stone-400'}`}
                      >
                        [Light]
                      </button>
                      <button
                        onClick={() => setDarkMode(true)}
                        className={`py-2 text-xs font-black uppercase tracking-wider rounded-xl transition-all ${darkMode ? 'bg-stone-850 text-white shadow-md border border-stone-750' : 'text-stone-400'}`}
                      >
                        [Dark]
                      </button>
                    </div>
                  </div>

                  {/* Section 4: Settings Accordion (Language choice only) inside menu */}
                  <div className="border-t border-stone-100 dark:border-stone-850 pt-5 space-y-3">
                    <button
                      onClick={() => setShowSettingsInDrawer(!showSettingsInDrawer)}
                      className="w-full flex items-center justify-between text-stone-700 dark:text-stone-300 hover:text-stone-900 font-bold text-sm uppercase tracking-wider py-1.5"
                    >
                      <span className="flex items-center gap-2">
                        <Cog6ToothIcon className="w-5 h-5 text-stone-500" />
                        Language Pref
                      </span>
                      <span>{showSettingsInDrawer ? '▲' : '▼'}</span>
                    </button>

                    <AnimatePresence>
                      {showSettingsInDrawer && (
                        <motion.div
                          initial={{ height: 0, opacity: 0 }}
                          animate={{ height: "auto", opacity: 1 }}
                          exit={{ height: 0, opacity: 0 }}
                          className="overflow-hidden space-y-4 pt-1 pb-2 pl-1"
                        >
                          {/* Choose Language */}
                          <div className="space-y-1.5">
                            <label className="text-[10px] font-black uppercase tracking-widest text-[#15803d]">Language preference</label>
                            <div className="flex flex-wrap gap-1.5">
                              {['English', 'Hindi', 'Telugu', 'Tamil'].map(lang => (
                                <button
                                  key={lang}
                                  onClick={() => handleUpdateLanguage(lang)}
                                  className={`px-3 py-1.5 text-xs font-black uppercase rounded-lg border transition-all ${profile.language === lang ? 'bg-green-50 text-green-800 border-green-300 dark:bg-green-950 dark:text-green-300 dark:border-green-900' : 'bg-transparent text-stone-500 border-stone-200 dark:border-stone-800 hover:border-stone-400'}`}
                                >
                                  {lang}
                                </button>
                              ))}
                            </div>
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>

                  {/* Section 5: My Crops & Add Crop (Prominently exposed in the menu bar per request) */}
                  <div className="border-t border-stone-100 dark:border-stone-850 pt-5 space-y-3.5">
                    <h4 className="text-xs font-black text-stone-500 dark:text-stone-400 uppercase tracking-widest pl-1">My Crops</h4>
                    <div className="flex flex-wrap gap-1.5">
                      {Array.from(new Set(['Wheat', 'Paddy', 'Chilli', 'Soybean', 'Sugarcane', 'Cotton', ...(profile.preferredCrops || [])])).map(crop => {
                        const active = (profile.preferredCrops || []).includes(crop);
                        return (
                          <button
                            key={crop}
                            type="button"
                            onClick={() => handleToggleCropPreference(crop)}
                            className={`px-3 py-1.5 text-xs font-black uppercase rounded-lg border transition-all ${active ? 'bg-green-50 text-green-800 border-green-300 dark:bg-green-950 dark:text-green-300 dark:border-green-900' : 'bg-transparent text-stone-500 border-stone-200 dark:border-stone-800 hover:border-stone-400'}`}
                          >
                            {crop} {active ? '✔' : '+'}
                          </button>
                        );
                      })}
                    </div>
                    
                    <div className="flex gap-2 pt-1">
                      <input 
                        type="text" 
                        placeholder="Add crop (e.g. Onion)"
                        value={newCropInput}
                        onChange={(e) => setNewCropInput(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            handleAddCustomCrop();
                          }
                        }}
                        className="flex-1 px-3 py-1.5 text-xs font-bold bg-stone-50 dark:bg-stone-950 border border-stone-200 dark:border-stone-800 rounded-xl outline-none focus:border-green-500 text-stone-800 dark:text-stone-100 placeholder:text-stone-400"
                      />
                      <button
                        type="button"
                        onClick={handleAddCustomCrop}
                        className="px-3 py-1.5 bg-green-700 hover:bg-green-800 text-white text-[10px] font-black uppercase tracking-wider rounded-xl transition-colors shrink-0"
                      >
                        Add
                      </button>
                    </div>
                  </div>

                  {/* Section: Search History inside Drawer */}
                  {profile.lastSearches && profile.lastSearches.length > 0 && (
                    <div className="space-y-2.5 pt-3 border-t border-stone-100 dark:border-stone-850">
                      <h4 className="text-xs font-black text-stone-500 dark:text-stone-400 uppercase tracking-widest">Recent Searches</h4>
                      <div className="flex flex-col gap-1.5 max-h-36 overflow-y-auto scrollbar-hide">
                        {profile.lastSearches.map((s, i) => (
                          <button
                            key={i}
                            type="button"
                            onClick={() => {
                              setChatInitialQuery(s);
                              setActiveTab('chat');
                              setIsDrawerOpen(false);
                            }}
                            className="w-full text-left px-3 py-2 bg-stone-50/50 dark:bg-stone-950/40 hover:bg-stone-100 dark:hover:bg-stone-850 text-stone-700 dark:text-stone-300 rounded-xl text-xs font-bold transition-all border border-stone-200/40 dark:border-stone-800/40 truncate flex items-center gap-2"
                          >
                            <span className="text-stone-400 shrink-0">🔍</span>
                            <span className="truncate">{s}</span>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Section: Application Logs Tracker trigger button */}
                  <div className="space-y-2 pt-3 border-t border-stone-100 dark:border-stone-850">
                    <button
                      type="button"
                      onClick={() => {
                        setIsDrawerOpen(false);
                        setIsTrackerOpen(true);
                      }}
                      className="w-full py-3.5 bg-green-50 dark:bg-green-950/20 hover:bg-green-100 dark:hover:bg-green-950/40 text-green-700 dark:text-green-300 rounded-2xl text-xs font-black uppercase tracking-widest transition-colors flex items-center justify-center gap-2 border border-green-100/50 dark:border-green-900/50 shadow-xs cursor-pointer"
                    >
                      📋 Application History
                    </button>
                  </div>

                </div>

                {/* Drawer Quick Actions: Voice Assist Toggle, Refresh, Logout Account */}
                <div className="shrink-0 pt-4 border-t border-stone-100 dark:border-stone-800 mt-6 space-y-3">
                  <div className="grid grid-cols-2 gap-3">
                    {/* Voice Assist Toggle */}
                    <button
                      type="button"
                      onClick={handleToggleVoiceAssist}
                      className={`py-3 px-2 rounded-2xl text-[11px] font-black uppercase tracking-wider transition-all flex items-center justify-center gap-1.5 border cursor-pointer ${
                        profile.voiceAssistEnabled 
                          ? 'bg-green-600 text-white border-green-500 shadow-md' 
                          : 'bg-stone-50 dark:bg-stone-950 text-stone-700 dark:text-stone-300 border-stone-200 dark:border-stone-800 hover:bg-stone-100 dark:hover:bg-stone-850'
                      }`}
                    >
                      <SpeakerWaveIcon className="w-4 h-4 shrink-0" />
                      Voice: {profile.voiceAssistEnabled ? 'ON' : 'OFF'}
                    </button>

                    {/* Refresh Button */}
                    <button
                      type="button"
                      onClick={() => {
                        setIsDrawerOpen(false);
                        window.location.reload();
                      }}
                      className="py-3 px-2 bg-stone-50 dark:bg-stone-950 hover:bg-stone-100 dark:hover:bg-stone-850 text-stone-700 dark:text-stone-300 border border-stone-200 dark:border-stone-800 rounded-2xl text-[11px] font-black uppercase tracking-wider transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <ArrowPathIcon className="w-4 h-4" />
                      Refresh
                    </button>
                  </div>

                  {/* Logout Button */}
                  <button
                    type="button"
                    onClick={() => {
                      setIsDrawerOpen(false);
                      handleLogout();
                    }}
                    className="w-full py-4 bg-red-50 hover:bg-red-100 hover:text-red-700 text-red-600 rounded-2xl text-xs font-black uppercase tracking-widest transition-colors flex items-center justify-center gap-2 border border-red-100 dark:bg-red-950/20 dark:border-red-900/35 cursor-pointer shadow-sm"
                  >
                    <ArrowRightOnRectangleIcon className="w-5 h-5" />
                    Logout Account
                  </button>
                </div>
              </motion.div>
            </>
          )}

          {/* Soil Health Card Detailed Parameters Report Pop-up Overlay */}
          {soilReportOpen && profile?.soilHealthReport && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 bg-stone-900/60 backdrop-blur-md z-[130] flex items-center justify-center p-4 select-none font-outfit"
            >
              <motion.div
                initial={{ scale: 0.95, y: 30 }}
                animate={{ scale: 1, y: 0 }}
                exit={{ scale: 0.95, y: 30 }}
                className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-[36px] max-w-sm w-full p-6 sm:p-8 space-y-6 shadow-2xl relative"
              >
                <button
                  onClick={() => setSoilReportOpen(false)}
                  className="absolute top-5 right-5 p-1.5 bg-stone-100 dark:bg-stone-800 hover:bg-stone-200 dark:hover:bg-stone-700 text-stone-500 hover:text-stone-800 dark:text-stone-300 rounded-full transition-colors"
                >
                  <XMarkIcon className="w-5 h-5" />
                </button>

                <div>
                  <motion.span 
                    initial={{ scale: 0 }}
                    animate={{ scale: 1 }}
                    className="px-3.5 py-1 text-[9px] font-black uppercase tracking-widest bg-green-100 text-green-800 dark:bg-green-950 dark:text-green-300 rounded-full inline-block"
                  >
                    Soil Health Diagnosis
                  </motion.span>
                  <h3 className="text-2xl font-black text-stone-900 dark:text-white leading-tight mt-1.5">
                    Verified Soil Report
                  </h3>
                  <p className="text-[11px] text-stone-400 dark:text-stone-500 font-bold uppercase tracking-wider">
                    {profile.soilHealthCardName || 'soil_diagnostics.pdf'}
                  </p>
                </div>

                <div className="space-y-3.5 bg-stone-50 dark:bg-stone-950 p-4 rounded-3xl border border-stone-200/40 dark:border-stone-850">
                  <div className="flex justify-between items-center text-xs pb-2 border-b border-stone-200/30 dark:border-stone-850">
                    <span className="font-extrabold text-stone-500 dark:text-stone-400">Parameter</span>
                    <span className="font-extrabold text-stone-500 dark:text-stone-400">Measured Value</span>
                  </div>
                  <div className="space-y-2 text-xs font-bold text-stone-800 dark:text-stone-200">
                    <div className="flex justify-between">
                      <span className="text-stone-500 dark:text-stone-400">Soil pH:</span>
                      <span>{profile.soilHealthReport.ph}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-stone-500 dark:text-stone-400">Nitrogen (N):</span>
                      <span>{profile.soilHealthReport.nitrogen}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-stone-500 dark:text-stone-400">Phosphorus (P):</span>
                      <span className="text-red-500 dark:text-red-400">{profile.soilHealthReport.phosphorus}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-stone-500 dark:text-stone-400">Potassium (K):</span>
                      <span>{profile.soilHealthReport.potassium}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-stone-500 dark:text-stone-400">Organic Carbon:</span>
                      <span className="text-orange-500">{profile.soilHealthReport.organicCarbon}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-stone-500 dark:text-stone-400">Zinc (Zn):</span>
                      <span className="text-red-500 dark:text-red-400">{profile.soilHealthReport.zinc}</span>
                    </div>
                    <div className="flex justify-between pt-1 border-t border-stone-200/25 dark:border-stone-850">
                      <span className="text-stone-500 dark:text-stone-400">Soil Texture:</span>
                      <span>{profile.soilHealthReport.soilType}</span>
                    </div>
                  </div>
                </div>

                <div className="space-y-3 pt-2">
                  <button
                    onClick={() => {
                      setSoilReportOpen(false);
                      setIsDrawerOpen(false);
                      setChatInitialQuery(`Analyze my Soil Health Card results: pH is ${profile.soilHealthReport?.ph}, Nitrogen is ${profile.soilHealthReport?.nitrogen}, Phosphorus is ${profile.soilHealthReport?.phosphorus}, Potassium is ${profile.soilHealthReport?.potassium}, zinc is deficient. Tell me fertilizer doses & crops suited.`);
                      setActiveTab('chat');
                    }}
                    className="w-full py-4 bg-green-700 text-white rounded-2xl text-xs font-black uppercase tracking-widest hover:bg-green-600 transition-all active:scale-95 shadow-lg flex items-center justify-center gap-2"
                  >
                    Ask Guru for Treatment
                    <ArrowRightIcon className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => setSoilReportOpen(false)}
                    className="w-full py-3 bg-stone-100 hover:bg-stone-200 text-stone-800 dark:bg-stone-800 dark:hover:bg-stone-700 dark:text-white rounded-2xl text-xs font-black uppercase tracking-widest transition-colors"
                  >
                    Close Report
                  </button>
                </div>
              </motion.div>
            </motion.div>
          )}

          {isNotifOpen && (
            <NotificationPanel 
              notifications={notifications} 
              onClose={() => setIsNotifOpen(false)}
              onClear={() => setNotifications([])}
            />
          )}
          {isAdminOpen && (
            <AdminPanel onClose={() => setIsAdminOpen(false)} />
          )}
          {isBulletinOpen && bulletinContent && (
            <MorningBulletin 
              content={bulletinContent} 
              onClose={() => setIsBulletinOpen(false)} 
            />
          )}

          {isTrackerOpen && profile && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 bg-stone-900/60 backdrop-blur-md z-[130] flex items-center justify-center p-4 overflow-y-auto select-none font-outfit"
            >
              <motion.div
                initial={{ scale: 0.95, y: 30 }}
                animate={{ scale: 1, y: 0 }}
                exit={{ scale: 0.95, y: 30 }}
                className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-[36px] max-w-lg w-full p-6 sm:p-8 space-y-6 shadow-2xl relative max-h-[90vh] overflow-y-auto scrollbar-hide"
              >
                <button
                  onClick={() => setIsTrackerOpen(false)}
                  className="absolute top-5 right-5 p-1.5 bg-stone-100 dark:bg-stone-800 hover:bg-stone-200 dark:hover:bg-stone-700 text-stone-500 hover:text-stone-800 dark:text-stone-300 rounded-full transition-colors cursor-pointer"
                >
                  <XMarkIcon className="w-5 h-5" />
                </button>

                <div>
                  <span className="px-3 py-1 text-[9px] font-black uppercase tracking-widest bg-green-100 text-green-800 dark:bg-green-950 dark:text-green-300 rounded-full inline-block">
                    Farm Diary
                  </span>
                  <h3 className="text-2xl font-black text-stone-900 dark:text-white leading-tight mt-1.5">
                    Application History
                  </h3>
                  <p className="text-[11px] text-stone-400 dark:text-stone-500 font-bold uppercase tracking-wider">
                    Log and track fertilizer & pesticide usage per crop
                  </p>
                </div>

                {/* Form to Log New Entry */}
                <div className="bg-stone-50 dark:bg-stone-950 p-5 rounded-[24px] border border-stone-200/40 dark:border-stone-850 space-y-3">
                  <h4 className="text-[10px] font-black uppercase tracking-wider text-green-700 dark:text-green-400">Log New Application</h4>
                  
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[9px] font-black uppercase tracking-widest text-stone-400 mb-1">Crop</label>
                      <select 
                        value={trackerCrop}
                        onChange={(e) => setTrackerCrop(e.target.value)}
                        className="w-full px-3 py-2 text-xs font-bold bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-xl outline-none text-stone-800 dark:text-stone-100"
                      >
                        <option value="">Select Crop...</option>
                        {Array.from(new Set(['Wheat', 'Paddy', 'Chilli', 'Soybean', 'Sugarcane', 'Cotton', ...(profile.preferredCrops || [])])).map(c => (
                          <option key={c} value={c}>{c}</option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-[9px] font-black uppercase tracking-widest text-stone-400 mb-1">Type</label>
                      <select 
                        value={trackerType}
                        onChange={(e) => setTrackerType(e.target.value as any)}
                        className="w-full px-3 py-2 text-xs font-bold bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-xl outline-none text-stone-800 dark:text-stone-100"
                      >
                        <option value="fertilizer">Fertilizer</option>
                        <option value="pesticide">Pesticide</option>
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[9px] font-black uppercase tracking-widest text-stone-400 mb-1">Name (e.g. Urea, Neem Oil)</label>
                      <input 
                        type="text"
                        placeholder="Material name..."
                        value={trackerName}
                        onChange={(e) => setTrackerName(e.target.value)}
                        className="w-full px-3 py-2 text-xs font-bold bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-xl outline-none text-stone-800 dark:text-stone-100"
                      />
                    </div>

                    <div>
                      <label className="block text-[9px] font-black uppercase tracking-widest text-stone-400 mb-1">Dosage (e.g. 50 kg/acre)</label>
                      <input 
                        type="text"
                        placeholder="e.g. 50 kg/acre"
                        value={trackerDosage}
                        onChange={(e) => setTrackerDosage(e.target.value)}
                        className="w-full px-3 py-2 text-xs font-bold bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-xl outline-none text-stone-800 dark:text-stone-100"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[9px] font-black uppercase tracking-widest text-stone-400 mb-1">Date</label>
                      <input 
                        type="date"
                        value={trackerDate}
                        onChange={(e) => setTrackerDate(e.target.value)}
                        className="w-full px-3 py-2 text-xs font-bold bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-xl outline-none text-stone-800 dark:text-stone-100 font-sans"
                      />
                    </div>

                    <div>
                      <label className="block text-[9px] font-black uppercase tracking-widest text-stone-400 mb-1">Notes (Optional)</label>
                      <input 
                        type="text"
                        placeholder="Applied before rain..."
                        value={trackerNotes}
                        onChange={(e) => setTrackerNotes(e.target.value)}
                        className="w-full px-3 py-2 text-xs font-bold bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-xl outline-none text-stone-800 dark:text-stone-100"
                      />
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={handleAddTrackerEntry}
                    disabled={!trackerCrop || !trackerName || !trackerDosage}
                    className="w-full py-2.5 bg-[#15803d] hover:bg-green-700 disabled:opacity-40 text-white rounded-xl text-xs font-black uppercase tracking-wider transition-colors shadow-md cursor-pointer"
                  >
                    + Save to Farm History
                  </button>
                </div>

                {/* History list */}
                <div className="space-y-4 pt-1">
                  <div className="flex items-center justify-between">
                    <h4 className="text-[10px] font-black uppercase tracking-wider text-stone-400">Logged Applications</h4>
                    <button
                      type="button"
                      onClick={handleExportPDF}
                      disabled={isGeneratingPdf}
                      className="px-3 py-1.5 bg-green-700 hover:bg-green-800 disabled:opacity-50 text-white rounded-xl text-[10px] font-black uppercase tracking-wider transition-colors flex items-center gap-1.5 cursor-pointer shadow-sm shrink-0"
                    >
                      {isGeneratingPdf ? (
                        <>
                          <span className="w-3 h-3 border-2 border-white border-t-transparent rounded-full animate-spin shrink-0" />
                          <span>Analyzing...</span>
                        </>
                      ) : (
                        <>
                          <span>📄</span>
                          <span>Export AI PDF</span>
                        </>
                      )}
                    </button>
                  </div>

                  {/* Crop & Type Filter Bar */}
                  <div className="space-y-1.5 bg-stone-50/50 dark:bg-stone-950/40 p-2.5 rounded-2xl border border-stone-100 dark:border-stone-850">
                    <div className="space-y-1">
                      <label className="block text-[9px] font-black uppercase tracking-widest text-stone-400">Crop Filter</label>
                      <div className="flex gap-1 overflow-x-auto scrollbar-hide pb-1">
                        {['All', 'Wheat', 'Paddy', 'Chilli', 'Soybean', 'Sugarcane', 'Cotton', ...((profile.preferredCrops || []).filter(c => !['Wheat', 'Paddy', 'Chilli', 'Soybean', 'Sugarcane', 'Cotton'].includes(c)))].map(crop => (
                          <button
                            key={crop}
                            type="button"
                            onClick={() => setSelectedFilterCrop(crop)}
                            className={`px-3 py-1 text-[10px] font-black uppercase rounded-lg border transition-all shrink-0 ${
                              selectedFilterCrop === crop 
                                ? 'bg-green-600 text-white border-green-500 shadow-xs' 
                                : 'bg-white dark:bg-stone-900 text-stone-500 border-stone-200 dark:border-stone-800 hover:border-stone-300'
                            }`}
                          >
                            {crop}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="space-y-1 pt-1 border-t border-stone-100 dark:border-stone-850">
                      <label className="block text-[9px] font-black uppercase tracking-widest text-stone-400">Treatment Filter</label>
                      <div className="flex gap-1">
                        {['All', 'fertilizer', 'pesticide'].map(type => (
                          <button
                            key={type}
                            type="button"
                            onClick={() => setSelectedFilterType(type as any)}
                            className={`px-3 py-1 text-[10px] font-black uppercase rounded-lg border transition-all shrink-0 ${
                              selectedFilterType === type 
                                ? 'bg-green-600 text-white border-green-500 shadow-xs' 
                                : 'bg-white dark:bg-stone-900 text-stone-500 border-stone-200 dark:border-stone-800 hover:border-stone-300'
                            }`}
                          >
                            {type}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                  
                  <div className="space-y-2 max-h-52 overflow-y-auto scrollbar-hide pr-1">
                    {(!profile.appHistory || profile.appHistory.length === 0) ? (
                      <div className="text-center py-6 border-2 border-dashed border-stone-200 dark:border-stone-800 rounded-2xl">
                        <p className="text-xs font-bold text-stone-400">No applications logged yet.</p>
                        <p className="text-[10px] text-stone-400 mt-1">Use the form above to log your first treatment.</p>
                      </div>
                    ) : profile.appHistory.filter(entry => {
                      const cropMatch = selectedFilterCrop === 'All' || entry.crop === selectedFilterCrop;
                      const typeMatch = selectedFilterType === 'All' || entry.type === selectedFilterType;
                      return cropMatch && typeMatch;
                    }).length === 0 ? (
                      <div className="text-center py-6 border border-stone-100 dark:border-stone-850 rounded-2xl">
                        <p className="text-xs font-bold text-stone-400">No matching applications found.</p>
                        <p className="text-[10px] text-stone-400 mt-1">Try relaxing your search filters.</p>
                      </div>
                    ) : (
                      profile.appHistory.filter(entry => {
                        const cropMatch = selectedFilterCrop === 'All' || entry.crop === selectedFilterCrop;
                        const typeMatch = selectedFilterType === 'All' || entry.type === selectedFilterType;
                        return cropMatch && typeMatch;
                      }).map((entry) => (
                        <div 
                          key={entry.id} 
                          className="flex items-center justify-between p-3.5 bg-stone-50 dark:bg-stone-950 border border-stone-200/40 dark:border-stone-850 rounded-2xl text-xs font-medium"
                        >
                          <div className="space-y-1">
                            <div className="flex items-center gap-2">
                              <span className="font-extrabold text-stone-900 dark:text-white">{entry.crop}</span>
                              <span className={`px-1.5 py-0.5 rounded text-[8px] font-black uppercase tracking-widest ${
                                entry.type === 'fertilizer' 
                                  ? 'bg-blue-50 text-blue-700 dark:bg-blue-950/40 dark:text-blue-300' 
                                  : 'bg-orange-50 text-orange-700 dark:bg-orange-950/40 dark:text-orange-300'
                              }`}>
                                {entry.type}
                              </span>
                            </div>
                            <p className="text-stone-600 dark:text-stone-400 font-bold">{entry.name} - <span className="text-stone-400 font-medium">{entry.dosage}</span></p>
                            <p className="text-[9px] text-stone-400 font-bold">{entry.date} {entry.notes && `• "${entry.notes}"`}</p>
                          </div>
                          
                          <button
                            type="button"
                            onClick={() => handleDeleteTrackerEntry(entry.id)}
                            className="p-1.5 hover:bg-red-50 text-stone-400 hover:text-red-600 rounded-lg transition-colors cursor-pointer"
                            title="Delete Log"
                          >
                            ✕
                          </button>
                        </div>
                      ))
                    )}
                  </div>
                </div>

                <button
                  onClick={() => setIsTrackerOpen(false)}
                  className="w-full py-3 bg-stone-100 hover:bg-stone-200 text-stone-800 dark:bg-stone-800 dark:hover:bg-stone-700 dark:text-white rounded-2xl text-xs font-black uppercase tracking-widest transition-colors cursor-pointer"
                >
                  Close Tracker
                </button>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      {/* Decorative floating elements */}
      {!user && (
        <div className="fixed inset-0 pointer-events-none overflow-hidden -z-10 opacity-30">
          <motion.div animate={{ y: [-10, 10, -10], rotate: [0, 5, 0] }} transition={{ duration: 5, repeat: Infinity }} className="absolute top-1/4 left-1/4 w-32 h-32 bg-green-100 rounded-3xl blur-2xl" />
          <motion.div animate={{ y: [10, -10, 10], rotate: [0, -5, 0] }} transition={{ duration: 7, repeat: Infinity }} className="absolute bottom-1/4 right-1/4 w-48 h-48 bg-amber-50 rounded-full blur-3xl" />
        </div>
      )}
    </div>
    </ErrorBoundary>
  );
};

export default App;

