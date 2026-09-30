import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  HomeModernIcon, 
  MapPinIcon, 
  PencilSquareIcon, 
  CheckCircleIcon, 
  ExclamationTriangleIcon,
  ArrowPathIcon,
  SparklesIcon,
  DocumentTextIcon,
  XMarkIcon,
  ClockIcon,
  CalendarIcon
} from '@heroicons/react/24/outline';
import { FarmProfile, FarmerProfile, User } from '../types';
import { BottomNavigation } from './BottomNavigation';
import { FarmMemoryView } from './FarmMemory';
import { DailyIntelligence } from './DailyIntelligence';

interface MyFarmProps {
  user: User | null;
  profile: FarmerProfile | null;
  activeTab: 'chat' | 'mandi' | 'soil' | 'tools' | 'schemes' | 'farm';
  setActiveTab: (tab: any) => void;
}

const KARNATAKA_DISTRICTS = [
  'Shivamogga',
  'Chikkamagaluru',
  'Uttara Kannada',
  'Dakshina Kannada',
  'Udupi',
  'Davanagere',
  'Hassan',
  'Tumakuru',
  'Belagavi',
  'Dharwad',
  'Mandya',
  'Mysuru',
  'Kolar',
  'Bagalkote',
  'Ballari',
  'Chamarajanagara',
  'Chikkaballapura',
  'Chitradurga',
  'Gadag',
  'Haveri',
  'Kalaburagi',
  'Kodagu',
  'Koppal',
  'Raichur',
  'Ramanagara',
  'Vijayapura',
  'Yadgir'
];

const COMMON_CROPS = [
  { en: 'Arecanut', kn: 'ಅಡಿಕೆ' },
  { en: 'Coconut', kn: 'ತೆಂಗು' },
  { en: 'Black Pepper', kn: 'ಕಾಳುಮೆಣಸು' },
  { en: 'Cardamom', kn: 'ಏಲಕ್ಕಿ' },
  { en: 'Ginger', kn: 'ಶುಂಠಿ' },
  { en: 'Paddy', kn: 'ಭತ್ತ' },
  { en: 'Maize', kn: 'ಜೋಳ' },
  { en: 'Cotton', kn: 'ಹತ್ತಿ' },
  { en: 'Coffee', kn: 'ಕಾಫಿ' },
  { en: 'Sugarcane', kn: 'ಕಬ್ಬು' }
];

const IRRIGATION_TYPES = [
  { en: 'Drip Irrigation', kn: 'ಹನಿ ನೀರಾವರಿ' },
  { en: 'Sprinkler', kn: 'ತುಂತುರು ನೀರಾವರಿ' },
  { en: 'Borewell / Flood', kn: 'ಬೋರ್‌ವೆಲ್ / ಕಾಲುವೆ ಹರಿವು' },
  { en: 'Rainfed', kn: 'ಮಳೆಯಾಶ್ರಿತ' },
  { en: 'Canal', kn: 'ಕಾಲುವೆ ನೀರಾವರಿ' }
];

export const MyFarm: React.FC<MyFarmProps> = ({
  user,
  profile,
  activeTab,
  setActiveTab
}) => {
  const isKannada = profile?.language === 'Kannada';

  // Farm Profile State
  const [farmProfile, setFarmProfile] = useState<FarmProfile | null>(null);
  const [subTab, setSubTab] = useState<'intelligence' | 'profile' | 'memory'>('intelligence');
  const [targetMemoryId, setTargetMemoryId] = useState<string | null>(null);
  const [memoryActionContext, setMemoryActionContext] = useState<'update' | 'view' | null>(null);
  const [isEditing, setIsEditing] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [validationErrors, setValidationErrors] = useState<Record<string, string>>({});

  // Form Fields State (Strictly matching the 11 required/optional fields)
  const [farmerName, setFarmerName] = useState('');
  const [state, setState] = useState('Karnataka');
  const [district, setDistrict] = useState('');
  const [taluk, setTaluk] = useState('');
  const [village, setVillage] = useState('');
  const [crop, setCrop] = useState('');
  const [farmArea, setFarmArea] = useState('');
  const [cropAge, setCropAge] = useState('');
  const [irrigationType, setIrrigationType] = useState('');
  const [soilInfo, setSoilInfo] = useState('');
  const [notes, setNotes] = useState('');
  const [profileSource, setProfileSource] = useState<'server' | 'cache' | null>(null);

  const getUserCacheKey = () => {
    return user?.id ? `krutha_farm_profile_${user.id}` : null;
  };

  // Fetch Farm Profile on Mount or when User changes
  const fetchFarmProfile = async () => {
    setIsLoading(true);
    setErrorMsg(null);

    const sessionId = localStorage.getItem('krutha_session_id');
    const headers: Record<string, string> = {
      'Accept': 'application/json'
    };
    if (sessionId) {
      headers['x-session-id'] = sessionId;
    }

    try {
      const res = await fetch(`/api/farm-profile?_t=${Date.now()}`, {
        method: 'GET',
        headers,
        credentials: 'include'
      });

      if (res.ok) {
        const data = await res.json();
        if (data.success && data.farmProfile) {
          setFarmProfile(data.farmProfile);
          populateForm(data.farmProfile);
          setIsEditing(false);
          setProfileSource('server');
          // Update local backup
          const cacheKey = getUserCacheKey();
          if (cacheKey) {
            try {
              localStorage.setItem(cacheKey, JSON.stringify(data.farmProfile));
            } catch (e) {
              // storage full
            }
          }
        } else {
          // No profile saved yet: enter creation mode
          setFarmProfile(null);
          setProfileSource(null);
          // If existing user has a name, pre-fill as convenience, otherwise empty
          if (user?.name && user.name !== 'Farmer') {
            setFarmerName(user.name);
          }
          if (profile?.district) {
            setDistrict(profile.district);
          }
          setIsEditing(true);
        }
      } else if (res.status === 401) {
        setErrorMsg(isKannada ? 'ದಯವಿಟ್ಟು ನಿಮ್ಮ ಜಮೀನಿನ ವಿವರ ನೋಡಲು ಲಾಗಿನ್ ಆಗಿ.' : 'Please sign in to view your farm profile.');
      } else {
        throw new Error(`Server returned status ${res.status}`);
      }
    } catch (err: any) {
      console.warn('[MY FARM] Failed to fetch from server. Checking local backup...', err);
      // Local backup check
      const cacheKey = getUserCacheKey();
      if (cacheKey) {
        try {
          const cached = localStorage.getItem(cacheKey);
          if (cached) {
            const parsed = JSON.parse(cached);
            setFarmProfile(parsed);
            populateForm(parsed);
            setIsEditing(false);
            setProfileSource('cache');
            setErrorMsg(isKannada ? 'ಆಫ್‌ಲೈನ್ ಮೋಡ್: ಸ್ಥಳೀಯವಾಗಿ ಸಂಗ್ರಹಿಸಿದ ಜಮೀನಿನ ವಿವರವನ್ನು ಪ್ರದರ್ಶಿಸಲಾಗುತ್ತಿದೆ.' : 'Offline mode: Showing cached farm profile.');
          } else {
            setErrorMsg(isKannada ? 'ನೆಟ್‌ವರ್ಕ್ ದೋಷ. ದಯವಿಟ್ಟು ಇಂಟರ್ನೆಟ್ ಸಂಪರ್ಕವನ್ನು ಪರಿಶೀಲಿಸಿ.' : 'Network connection issue. Please check your internet connection.');
          }
        } catch (cacheErr) {
          setErrorMsg(isKannada ? 'ಪ್ರೊಫೈಲ್ ಲೋಡ್ ಮಾಡಲು ಸಾಧ್ಯವಾಗಿಲ್ಲ.' : 'Unable to load profile. Please try again.');
        }
      } else {
        setErrorMsg(isKannada ? 'ನೆಟ್‌ವರ್ಕ್ ದೋಷ. ದಯವಿಟ್ಟು ಇಂಟರ್ನೆಟ್ ಸಂಪರ್ಕವನ್ನು ಪರಿಶೀಲಿಸಿ.' : 'Network connection issue. Please check your internet connection.');
      }
    } finally {
      setIsLoading(false);
    }
  };

  const populateForm = (data: FarmProfile) => {
    setFarmerName(data.farmerName || '');
    setState(data.state || 'Karnataka');
    setDistrict(data.district || '');
    setTaluk(data.taluk || '');
    setVillage(data.village || '');
    setCrop(data.crop || '');
    setFarmArea(data.farmArea || '');
    setCropAge(data.cropAge || '');
    setIrrigationType(data.irrigationType || '');
    setSoilInfo(data.soilInfo || '');
    setNotes(data.notes || '');
  };

  useEffect(() => {
    fetchFarmProfile();
  }, [user?.id]);

  // Validation strictly checking the 9 required fields
  const validateForm = (): boolean => {
    const errors: Record<string, string> = {};

    if (!farmerName.trim()) {
      errors.farmerName = isKannada ? 'ರೈತರ ಹೆಸರು ಅಗತ್ಯವಿದೆ' : 'Farmer name is required';
    }
    if (!state.trim()) {
      errors.state = isKannada ? 'ರಾಜ್ಯದ ಹೆಸರು ಅಗತ್ಯವಿದೆ' : 'State is required';
    }
    if (!district.trim()) {
      errors.district = isKannada ? 'ಜಿಲ್ಲೆ ಅಗತ್ಯವಿದೆ' : 'District is required';
    }
    if (!taluk.trim()) {
      errors.taluk = isKannada ? 'ತಾಲೂಕು ಅಗತ್ಯವಿದೆ' : 'Taluk is required';
    }
    if (!village.trim()) {
      errors.village = isKannada ? 'ಗ್ರಾಮ / ಊರು ಅಗತ್ಯವಿದೆ' : 'Village is required';
    }
    if (!crop.trim()) {
      errors.crop = isKannada ? 'ಪ್ರಮುಖ ಬೆಳೆ ಅಗತ್ಯವಿದೆ' : 'Crop is required';
    }
    if (!farmArea.trim()) {
      errors.farmArea = isKannada ? 'ಜಮೀನಿನ ವಿಸ್ತೀರ್ಣ ಅಗತ್ಯವಿದೆ' : 'Farm area is required';
    }
    if (!cropAge.trim()) {
      errors.cropAge = isKannada ? 'ಬೆಳೆಯ ವಯಸ್ಸು ಅಗತ್ಯವಿದೆ' : 'Crop age is required';
    }
    if (!irrigationType.trim()) {
      errors.irrigationType = isKannada ? 'ನೀರಾವರಿ ವಿಧಾನ ಅಗತ್ಯವಿದೆ' : 'Irrigation type is required';
    }

    setValidationErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSaving) return;
    setErrorMsg(null);
    setSuccessMsg(null);

    if (!validateForm()) {
      setErrorMsg(isKannada ? 'ದಯವಿಟ್ಟು ಎಲ್ಲಾ ಕಡ್ಡಾಯ ಕ್ಷೇತ್ರಗಳನ್ನು ಭರ್ತಿ ಮಾಡಿ.' : 'Please fill all required fields marked with *.');
      return;
    }

    setIsSaving(true);

    const sessionId = localStorage.getItem('krutha_session_id');
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      'Accept': 'application/json'
    };
    if (sessionId) {
      headers['x-session-id'] = sessionId;
    }

    const payload = {
      farmerName: farmerName.trim(),
      state: state.trim(),
      district: district.trim(),
      taluk: taluk.trim(),
      village: village.trim(),
      crop: crop.trim(),
      farmArea: farmArea.trim(),
      cropAge: cropAge.trim(),
      irrigationType: irrigationType.trim(),
      soilInfo: soilInfo.trim(),
      notes: notes.trim()
    };

    try {
      const res = await fetch('/api/farm-profile', {
        method: 'POST',
        headers,
        credentials: 'include',
        body: JSON.stringify(payload)
      });

      const data = await res.json();

      if (res.ok && data.success && data.farmProfile) {
        setFarmProfile(data.farmProfile);
        setIsEditing(false);
        setProfileSource('server');
        setSuccessMsg(isKannada ? 'ನಿಮ್ಮ ಜಮೀನಿನ ವಿವರ ಯಶಸ್ವಿಯಾಗಿ ಉಳಿಸಲಾಗಿದೆ!' : 'Farm profile saved successfully!');
        
        // Cache locally for resilient offline access
        const cacheKey = getUserCacheKey();
        if (cacheKey) {
          try {
            localStorage.setItem(cacheKey, JSON.stringify(data.farmProfile));
          } catch (e) {
            // storage full
          }
        }

        setTimeout(() => setSuccessMsg(null), 4000);
      } else {
        throw new Error(data.error || 'Failed to save farm profile');
      }
    } catch (err: any) {
      console.error('[MY FARM SAVE ERROR]:', err);
      setErrorMsg(err.message || (isKannada ? 'ಉಳಿಸಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ. ದಯವಿಟ್ಟು ಮತ್ತೊಮ್ಮೆ ಪ್ರಯತ್ನಿಸಿ.' : 'Failed to save profile. Please check your connection and try again.'));
    } finally {
      setIsSaving(false);
    }
  };

  const handleCancel = () => {
    if (farmProfile) {
      populateForm(farmProfile);
      setValidationErrors({});
      setErrorMsg(null);
      setIsEditing(false);
    }
  };

  return (
    <div className="flex flex-col h-full bg-stone-50 dark:bg-stone-950 font-outfit text-stone-800 dark:text-stone-100 overflow-y-auto">
      {/* Top Header */}
      <div className="bg-white dark:bg-stone-900 border-b border-stone-200 dark:border-stone-800 px-4 py-3 sm:px-6 shrink-0 sticky top-0 z-30 shadow-xs">
        <div className="max-w-2xl mx-auto">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-green-700 dark:bg-green-600 text-white flex items-center justify-center shadow-md">
                <HomeModernIcon className="w-6 h-6" />
              </div>
              <div>
                <h1 className="text-xl font-black text-stone-900 dark:text-white tracking-tight flex items-center gap-2">
                  {isKannada ? 'ನನ್ನ ಜಮೀನು' : 'My Farm'}
                  <span className="text-xs px-2 py-0.5 rounded-full bg-green-100 dark:bg-green-950/60 text-green-800 dark:text-green-300 font-bold border border-green-200 dark:border-green-900">
                    {subTab === 'memory' 
                      ? (isKannada ? 'ನೆನಪುಗಳು' : 'Memories') 
                      : (isKannada ? 'ಪ್ರೊಫೈಲ್' : 'Profile')}
                  </span>
                </h1>
                <p className="text-xs text-stone-500 dark:text-stone-400 font-medium">
                  {isKannada ? 'ಕೃತಾ ಕೃಷಿ ಸಂಗಾತಿ ವ್ಯವಸ್ಥೆ' : 'Krutha Farm Companion System'}
                </p>
              </div>
            </div>

            {subTab === 'profile' && farmProfile && !isEditing && (
              <button
                onClick={() => setIsEditing(true)}
                id="edit-farm-profile-btn"
                className="flex items-center gap-1.5 px-3.5 py-2 bg-stone-100 dark:bg-stone-800 hover:bg-green-50 dark:hover:bg-green-950/40 text-stone-700 dark:text-stone-200 hover:text-green-700 dark:hover:text-green-300 rounded-xl text-xs font-bold transition-all border border-stone-200 dark:border-stone-700 cursor-pointer"
              >
                <PencilSquareIcon className="w-4 h-4" />
                <span>{isKannada ? 'ತಿದ್ದುಪಡಿ' : 'Edit'}</span>
              </button>
            )}
          </div>

          {/* SubTab Toggle Bar */}
          <div className="mt-3 flex items-center p-1 bg-stone-100 dark:bg-stone-800 rounded-xl border border-stone-200 dark:border-stone-700">
            <button
              onClick={() => setSubTab('intelligence')}
              id="subtab-daily-intelligence"
              className={`flex-1 py-1.5 px-3 rounded-lg text-xs font-black transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                subTab === 'intelligence'
                  ? 'bg-white dark:bg-stone-900 text-green-700 dark:text-green-400 shadow-xs'
                  : 'text-stone-500 dark:text-stone-400 hover:text-stone-800 dark:hover:text-white'
              }`}
            >
              <CalendarIcon className="w-3.5 h-3.5" />
              <span>{isKannada ? 'ದೈನಂದಿನ ಮಾಹಿತಿ' : 'Daily Intelligence'}</span>
            </button>
            <button
              onClick={() => setSubTab('profile')}
              id="subtab-farm-profile"
              className={`flex-1 py-1.5 px-3 rounded-lg text-xs font-black transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                subTab === 'profile'
                  ? 'bg-white dark:bg-stone-900 text-green-700 dark:text-green-400 shadow-xs'
                  : 'text-stone-500 dark:text-stone-400 hover:text-stone-800 dark:hover:text-white'
              }`}
            >
              <HomeModernIcon className="w-3.5 h-3.5" />
              <span>{isKannada ? 'ಜಮೀನಿನ ವಿವರ (Profile)' : 'Farm Profile'}</span>
            </button>
            <button
              onClick={() => {
                setTargetMemoryId(null);
                setMemoryActionContext(null);
                setSubTab('memory');
              }}
              id="subtab-farm-memory"
              className={`flex-1 py-1.5 px-3 rounded-lg text-xs font-black transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                subTab === 'memory'
                  ? 'bg-white dark:bg-stone-900 text-green-700 dark:text-green-400 shadow-xs'
                  : 'text-stone-500 dark:text-stone-400 hover:text-stone-800 dark:hover:text-white'
              }`}
            >
              <ClockIcon className="w-3.5 h-3.5" />
              <span>{isKannada ? 'ಜಮೀನಿನ ನೆನಪುಗಳು (Farm Memory)' : 'Farm Memory'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Main Content Area */}
      {subTab === 'intelligence' ? (
        <DailyIntelligence
          isKannada={isKannada}
          onNavigateToProfile={() => setSubTab('profile')}
          onNavigateToMemory={(memoryId?: string) => {
            if (memoryId) {
              setTargetMemoryId(memoryId);
              setMemoryActionContext('update');
            } else {
              setTargetMemoryId(null);
              setMemoryActionContext(null);
            }
            setSubTab('memory');
          }}
          onNavigateToGuru={() => setActiveTab('chat')}
          onNavigateToSoil={() => setActiveTab('soil')}
          onNavigateToMandi={() => setActiveTab('mandi')}
          onNavigateToTools={(toolId) => {
            setActiveTab('tools');
            if (toolId) {
              setTimeout(() => {
                const el = document.getElementById(toolId) || document.getElementById(`tool-${toolId}`);
                if (el) {
                  el.scrollIntoView({ behavior: 'smooth' });
                }
              }, 150);
            }
          }}
        />
      ) : subTab === 'memory' ? (
        <FarmMemoryView
          user={user}
          profile={profile}
          farmProfile={farmProfile}
          onNavigateToProfile={() => setSubTab('profile')}
          initialMemoryId={targetMemoryId}
          initialAction={memoryActionContext}
          onClearInitialMemory={() => {
            setTargetMemoryId(null);
            setMemoryActionContext(null);
          }}
        />
      ) : (
      <div className="flex-1 max-w-2xl w-full mx-auto p-4 sm:p-6 pb-24 space-y-6">
        
        {/* Status Alerts */}
        <AnimatePresence>
          {successMsg && (
            <motion.div
              initial={{ opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              className="p-4 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/60 text-emerald-800 dark:text-emerald-300 flex items-center justify-between text-xs font-semibold shadow-xs"
              id="farm-success-alert"
            >
              <div className="flex items-center gap-2.5">
                <CheckCircleIcon className="w-5 h-5 text-emerald-600 shrink-0" />
                <span>{successMsg}</span>
              </div>
              <button onClick={() => setSuccessMsg(null)} className="p-1 hover:bg-emerald-100 rounded-lg">
                <XMarkIcon className="w-4 h-4" />
              </button>
            </motion.div>
          )}

          {errorMsg && (
            <motion.div
              initial={{ opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              className="p-4 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/60 text-amber-800 dark:text-amber-300 flex items-center justify-between text-xs font-semibold shadow-xs"
              id="farm-error-alert"
            >
              <div className="flex items-center gap-2.5">
                <ExclamationTriangleIcon className="w-5 h-5 text-amber-600 shrink-0" />
                <span>{errorMsg}</span>
              </div>
              <button 
                onClick={fetchFarmProfile}
                className="flex items-center gap-1 px-2.5 py-1 bg-amber-100 dark:bg-amber-900/60 rounded-lg text-amber-900 dark:text-amber-200 font-bold hover:bg-amber-200"
              >
                <ArrowPathIcon className="w-3.5 h-3.5" />
                <span>{isKannada ? 'ಮರುಪ್ರಯತ್ನಿಸಿ' : 'Retry'}</span>
              </button>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Loading Spinner */}
        {isLoading ? (
          <div className="py-20 flex flex-col items-center justify-center space-y-3">
            <ArrowPathIcon className="w-8 h-8 text-green-600 animate-spin" />
            <p className="text-xs text-stone-500 font-bold uppercase tracking-wider">
              {isKannada ? 'ಜಮೀನಿನ ವಿವರವನ್ನು ಲೋಡ್ ಮಾಡಲಾಗುತ್ತಿದೆ...' : 'Loading Farm Profile...'}
            </p>
          </div>
        ) : !farmProfile && !isEditing ? (
          /* Empty State - Prompt to Create Profile */
          <div className="bg-white dark:bg-stone-900 rounded-3xl p-6 sm:p-8 border border-stone-200 dark:border-stone-800 shadow-sm text-center space-y-5">
            <div className="w-16 h-16 rounded-full bg-green-100 dark:bg-green-950/50 text-green-700 dark:text-green-300 flex items-center justify-center mx-auto">
              <HomeModernIcon className="w-8 h-8" />
            </div>
            <div className="space-y-2">
              <h2 className="text-lg font-black text-stone-900 dark:text-white">
                {isKannada ? 'ನಿಮ್ಮ ಜಮೀನಿನ ಪ್ರೊಫೈಲ್ ಇನ್ನೂ ದಾಖಲಾಗಿಲ್ಲ' : 'No Farm Profile Registered Yet'}
              </h2>
              <p className="text-xs text-stone-500 dark:text-stone-400 max-w-md mx-auto leading-relaxed">
                {isKannada 
                  ? 'ನಿಮ್ಮ ಜಮೀನಿನ ಬೆಳೆ, ವಿಸ್ತೀರ್ಣ, ನೀರಾವರಿ ಮತ್ತು ಸ್ಥಳದ ವಿವರಗಳನ್ನು ಸೇರಿಸುವ ಮೂಲಕ ವೈಯಕ್ತಿಕಗೊಳಿಸಿದ ಕೃಷಿ ಸಲಹೆಗಳನ್ನು ಪಡೆಯಿರಿ.'
                  : 'Register your crop, farm area, irrigation method, and location to build the foundation of your personalized farm companion.'}
              </p>
            </div>
            <button
              onClick={() => setIsEditing(true)}
              id="create-farm-profile-cta-btn"
              className="px-6 py-3 bg-green-700 hover:bg-green-800 text-white font-bold text-sm rounded-2xl shadow-md hover:shadow-lg transition-all cursor-pointer inline-flex items-center gap-2"
            >
              <SparklesIcon className="w-4 h-4" />
              <span>{isKannada ? 'ಜಮೀನಿನ ವಿವರ ದಾಖಲಿಸಿ' : 'Create Farm Profile'}</span>
            </button>
          </div>
        ) : isEditing ? (
          /* Create / Edit Form */
          <form onSubmit={handleSave} className="space-y-6" id="farm-profile-form">
            <div className="bg-white dark:bg-stone-900 rounded-3xl p-5 sm:p-7 border border-stone-200 dark:border-stone-800 shadow-sm space-y-6">
              
              <div className="border-b border-stone-100 dark:border-stone-800 pb-3 flex items-center justify-between">
                <div>
                  <h2 className="text-base font-black text-stone-900 dark:text-white">
                    {farmProfile 
                      ? (isKannada ? 'ಜಮೀನಿನ ಪ್ರೊಫೈಲ್ ತಿದ್ದುಪಡಿ' : 'Edit Farm Profile') 
                      : (isKannada ? 'ಹೊಸ ಜಮೀನಿನ ಪ್ರೊಫೈಲ್ ರಚನೆ' : 'Create New Farm Profile')}
                  </h2>
                  <p className="text-xs text-stone-500 dark:text-stone-400 font-medium">
                    <span className="text-red-500 font-bold">*</span> {isKannada ? 'ಗುರುತಿಸಲಾದ ಕ್ಷೇತ್ರಗಳು ಕಡ್ಡಾಯ' : 'Marked fields are required'}
                  </p>
                </div>
                {farmProfile && (
                  <button
                    type="button"
                    onClick={handleCancel}
                    className="p-1.5 text-stone-400 hover:text-stone-600 dark:hover:text-stone-200 rounded-full hover:bg-stone-100 dark:hover:bg-stone-800"
                  >
                    <XMarkIcon className="w-5 h-5" />
                  </button>
                )}
              </div>

              {/* Section 1: Farmer & Location */}
              <div className="space-y-4">
                <h3 className="text-xs font-black text-green-700 dark:text-green-400 uppercase tracking-wider flex items-center gap-1.5">
                  <MapPinIcon className="w-4 h-4" />
                  <span>1. {isKannada ? 'ರೈತರು ಮತ್ತು ಸ್ಥಳದ ವಿವರ' : 'Farmer & Location Details'}</span>
                </h3>

                {/* 1. Farmer Name */}
                <div>
                  <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">
                    {isKannada ? 'ರೈತರ ಹೆಸರು' : 'Farmer Name'} <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    id="input-farmer-name"
                    value={farmerName}
                    onChange={(e) => setFarmerName(e.target.value)}
                    placeholder={isKannada ? 'ರೈತರ ಪೂರ್ಣ ಹೆಸರು' : 'e.g. Ramesh Gowda'}
                    className={`w-full px-3.5 py-2.5 rounded-xl border text-sm font-medium bg-stone-50 dark:bg-stone-950 text-stone-800 dark:text-stone-100 outline-none transition-all ${
                      validationErrors.farmerName 
                        ? 'border-red-400 focus:border-red-500' 
                        : 'border-stone-200 dark:border-stone-800 focus:border-green-600'
                    }`}
                  />
                  {validationErrors.farmerName && (
                    <p className="text-[11px] text-red-500 mt-1 font-semibold">{validationErrors.farmerName}</p>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  {/* 2. State */}
                  <div>
                    <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">
                      {isKannada ? 'ರಾಜ್ಯ' : 'State'} <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="text"
                      id="input-state"
                      value={state}
                      onChange={(e) => setState(e.target.value)}
                      placeholder="e.g. Karnataka"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-stone-200 dark:border-stone-800 text-sm font-medium bg-stone-50 dark:bg-stone-950 text-stone-800 dark:text-stone-100 outline-none focus:border-green-600 transition-all"
                    />
                    {validationErrors.state && (
                      <p className="text-[11px] text-red-500 mt-1 font-semibold">{validationErrors.state}</p>
                    )}
                  </div>

                  {/* 3. District */}
                  <div>
                    <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">
                      {isKannada ? 'ಜಿಲ್ಲೆ' : 'District'} <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="text"
                      id="input-district"
                      value={district}
                      onChange={(e) => setDistrict(e.target.value)}
                      placeholder={isKannada ? 'ಉದಾ. ಶಿವಮೊಗ್ಗ / ಚಿಕ್ಕಮಗಳೂರು' : 'e.g. Shivamogga'}
                      list="districts-list"
                      className={`w-full px-3.5 py-2.5 rounded-xl border text-sm font-medium bg-stone-50 dark:bg-stone-950 text-stone-800 dark:text-stone-100 outline-none transition-all ${
                        validationErrors.district 
                          ? 'border-red-400 focus:border-red-500' 
                          : 'border-stone-200 dark:border-stone-800 focus:border-green-600'
                      }`}
                    />
                    <datalist id="districts-list">
                      {KARNATAKA_DISTRICTS.map((d) => (
                        <option key={d} value={d} />
                      ))}
                    </datalist>
                    {validationErrors.district && (
                      <p className="text-[11px] text-red-500 mt-1 font-semibold">{validationErrors.district}</p>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  {/* 4. Taluk */}
                  <div>
                    <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">
                      {isKannada ? 'ತಾಲೂಕು' : 'Taluk'} <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="text"
                      id="input-taluk"
                      value={taluk}
                      onChange={(e) => setTaluk(e.target.value)}
                      placeholder={isKannada ? 'ಉದಾ. ತೀರ್ಥಹಳ್ಳಿ' : 'e.g. Thirthahalli'}
                      className={`w-full px-3.5 py-2.5 rounded-xl border text-sm font-medium bg-stone-50 dark:bg-stone-950 text-stone-800 dark:text-stone-100 outline-none transition-all ${
                        validationErrors.taluk 
                          ? 'border-red-400 focus:border-red-500' 
                          : 'border-stone-200 dark:border-stone-800 focus:border-green-600'
                      }`}
                    />
                    {validationErrors.taluk && (
                      <p className="text-[11px] text-red-500 mt-1 font-semibold">{validationErrors.taluk}</p>
                    )}
                  </div>

                  {/* 5. Village */}
                  <div>
                    <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">
                      {isKannada ? 'ಗ್ರಾಮ / ಊರು' : 'Village'} <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="text"
                      id="input-village"
                      value={village}
                      onChange={(e) => setVillage(e.target.value)}
                      placeholder={isKannada ? 'ಉದಾ. ಅಗುಂಬೆ' : 'e.g. Agumbe'}
                      className={`w-full px-3.5 py-2.5 rounded-xl border text-sm font-medium bg-stone-50 dark:bg-stone-950 text-stone-800 dark:text-stone-100 outline-none transition-all ${
                        validationErrors.village 
                          ? 'border-red-400 focus:border-red-500' 
                          : 'border-stone-200 dark:border-stone-800 focus:border-green-600'
                      }`}
                    />
                    {validationErrors.village && (
                      <p className="text-[11px] text-red-500 mt-1 font-semibold">{validationErrors.village}</p>
                    )}
                  </div>
                </div>
              </div>

              {/* Section 2: Crop & Farm Details */}
              <div className="space-y-4 pt-2 border-t border-stone-100 dark:border-stone-800">
                <h3 className="text-xs font-black text-green-700 dark:text-green-400 uppercase tracking-wider flex items-center gap-1.5">
                  <HomeModernIcon className="w-4 h-4" />
                  <span>2. {isKannada ? 'ಬೆಳೆ ಮತ್ತು ಜಮೀನಿನ ವಿವರ' : 'Crop & Land Specifications'}</span>
                </h3>

                {/* 6. Crop */}
                <div>
                  <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">
                    {isKannada ? 'ಪ್ರಮುಖ ಬೆಳೆ' : 'Primary Crop'} <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    id="input-crop"
                    value={crop}
                    onChange={(e) => setCrop(e.target.value)}
                    placeholder={isKannada ? 'ಉದಾ. ಅಡಿಕೆ / Arecanut' : 'e.g. Arecanut'}
                    className={`w-full px-3.5 py-2.5 rounded-xl border text-sm font-medium bg-stone-50 dark:bg-stone-950 text-stone-800 dark:text-stone-100 outline-none transition-all ${
                      validationErrors.crop 
                        ? 'border-red-400 focus:border-red-500' 
                        : 'border-stone-200 dark:border-stone-800 focus:border-green-600'
                    }`}
                  />
                  {/* Quick Crop Selector Chips */}
                  <div className="flex flex-wrap gap-1.5 mt-2">
                    {COMMON_CROPS.map((c) => (
                      <button
                        type="button"
                        key={c.en}
                        onClick={() => setCrop(isKannada ? `${c.kn} (${c.en})` : c.en)}
                        className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-all border ${
                          crop.includes(c.en) || crop.includes(c.kn)
                            ? 'bg-green-700 text-white border-green-700'
                            : 'bg-stone-100 dark:bg-stone-800 hover:bg-stone-200 text-stone-700 dark:text-stone-300 border-stone-200 dark:border-stone-700'
                        }`}
                      >
                        {isKannada ? `${c.kn}` : c.en}
                      </button>
                    ))}
                  </div>
                  {validationErrors.crop && (
                    <p className="text-[11px] text-red-500 mt-1 font-semibold">{validationErrors.crop}</p>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  {/* 7. Farm Area */}
                  <div>
                    <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">
                      {isKannada ? 'ಜಮೀನಿನ ವಿಸ್ತೀರ್ಣ' : 'Farm Area'} <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="text"
                      id="input-farm-area"
                      value={farmArea}
                      onChange={(e) => setFarmArea(e.target.value)}
                      placeholder={isKannada ? 'ಉದಾ. 4 ಎಕರೆ / 4 Acres' : 'e.g. 4 Acres / 1.5 Ha'}
                      className={`w-full px-3.5 py-2.5 rounded-xl border text-sm font-medium bg-stone-50 dark:bg-stone-950 text-stone-800 dark:text-stone-100 outline-none transition-all ${
                        validationErrors.farmArea 
                          ? 'border-red-400 focus:border-red-500' 
                          : 'border-stone-200 dark:border-stone-800 focus:border-green-600'
                      }`}
                    />
                    {validationErrors.farmArea && (
                      <p className="text-[11px] text-red-500 mt-1 font-semibold">{validationErrors.farmArea}</p>
                    )}
                  </div>

                  {/* 8. Crop Age */}
                  <div>
                    <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">
                      {isKannada ? 'ಬೆಳೆಯ ವಯಸ್ಸು' : 'Crop Age'} <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="text"
                      id="input-crop-age"
                      value={cropAge}
                      onChange={(e) => setCropAge(e.target.value)}
                      placeholder={isKannada ? 'ಉದಾ. 5 ವರ್ಷಗಳು / 6 ತಿಂಗಳು' : 'e.g. 5 Years / 6 Months'}
                      className={`w-full px-3.5 py-2.5 rounded-xl border text-sm font-medium bg-stone-50 dark:bg-stone-950 text-stone-800 dark:text-stone-100 outline-none transition-all ${
                        validationErrors.cropAge 
                          ? 'border-red-400 focus:border-red-500' 
                          : 'border-stone-200 dark:border-stone-800 focus:border-green-600'
                      }`}
                    />
                    {validationErrors.cropAge && (
                      <p className="text-[11px] text-red-500 mt-1 font-semibold">{validationErrors.cropAge}</p>
                    )}
                  </div>
                </div>

                {/* 9. Irrigation Type */}
                <div>
                  <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">
                    {isKannada ? 'ನೀರಾವರಿ ವಿಧಾನ' : 'Irrigation Type'} <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    id="input-irrigation-type"
                    value={irrigationType}
                    onChange={(e) => setIrrigationType(e.target.value)}
                    placeholder={isKannada ? 'ಉದಾ. ಹನಿ ನೀರಾವರಿ / Drip' : 'e.g. Drip Irrigation'}
                    className={`w-full px-3.5 py-2.5 rounded-xl border text-sm font-medium bg-stone-50 dark:bg-stone-950 text-stone-800 dark:text-stone-100 outline-none transition-all ${
                      validationErrors.irrigationType 
                        ? 'border-red-400 focus:border-red-500' 
                        : 'border-stone-200 dark:border-stone-800 focus:border-green-600'
                    }`}
                  />
                  {/* Quick Irrigation Selector Chips */}
                  <div className="flex flex-wrap gap-1.5 mt-2">
                    {IRRIGATION_TYPES.map((irr) => (
                      <button
                        type="button"
                        key={irr.en}
                        onClick={() => setIrrigationType(isKannada ? `${irr.kn} (${irr.en})` : irr.en)}
                        className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-all border ${
                          irrigationType.includes(irr.en) || irrigationType.includes(irr.kn)
                            ? 'bg-green-700 text-white border-green-700'
                            : 'bg-stone-100 dark:bg-stone-800 hover:bg-stone-200 text-stone-700 dark:text-stone-300 border-stone-200 dark:border-stone-700'
                        }`}
                      >
                        {isKannada ? irr.kn : irr.en}
                      </button>
                    ))}
                  </div>
                  {validationErrors.irrigationType && (
                    <p className="text-[11px] text-red-500 mt-1 font-semibold">{validationErrors.irrigationType}</p>
                  )}
                </div>
              </div>

              {/* Section 3: Optional Information */}
              <div className="space-y-4 pt-2 border-t border-stone-100 dark:border-stone-800">
                <h3 className="text-xs font-black text-stone-500 dark:text-stone-400 uppercase tracking-wider flex items-center gap-1.5">
                  <DocumentTextIcon className="w-4 h-4" />
                  <span>3. {isKannada ? 'ಹೆಚ್ಚುವರಿ ಮಾಹಿತಿ (ಐಚ್ಛಿಕ)' : 'Additional Information (Optional)'}</span>
                </h3>

                {/* 10. Soil Information (Optional) */}
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-xs font-bold text-stone-700 dark:text-stone-300">
                      {isKannada ? 'ಮಣ್ಣಿನ ವಿವರ' : 'Soil Information'}
                    </label>
                    <span className="text-[10px] text-stone-400 uppercase font-semibold">
                      {isKannada ? 'ಐಚ್ಛಿಕ' : 'Optional'}
                    </span>
                  </div>
                  <input
                    type="text"
                    id="input-soil-info"
                    value={soilInfo}
                    onChange={(e) => setSoilInfo(e.target.value)}
                    placeholder={isKannada ? 'ಉದಾ. ಕೆಂಪು ಮಣ್ಣು / Red Loam, pH 6.2' : 'e.g. Red Loamy Soil, pH 6.5, well drained'}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-stone-200 dark:border-stone-800 text-sm font-medium bg-stone-50 dark:bg-stone-950 text-stone-800 dark:text-stone-100 outline-none focus:border-green-600 transition-all"
                  />
                </div>

                {/* 11. Additional Notes (Optional) */}
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-xs font-bold text-stone-700 dark:text-stone-300">
                      {isKannada ? 'ಹೆಚ್ಚುವರಿ ಟಿಪ್ಪಣಿಗಳು' : 'Additional Notes'}
                    </label>
                    <span className="text-[10px] text-stone-400 uppercase font-semibold">
                      {isKannada ? 'ಐಚ್ಛಿಕ' : 'Optional'}
                    </span>
                  </div>
                  <textarea
                    id="input-notes"
                    rows={3}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder={isKannada ? 'ಮಿಶ್ರ ಬೆಳೆ, ಸಾವಯವ ಪದ್ಧತಿ ಅಥವಾ ಇತರ ವಿವರಗಳು...' : 'e.g. Intercropped with black pepper and cardamom. Organic compost applied annually.'}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-stone-200 dark:border-stone-800 text-sm font-medium bg-stone-50 dark:bg-stone-950 text-stone-800 dark:text-stone-100 outline-none focus:border-green-600 transition-all resize-none"
                  />
                </div>
              </div>

              {/* Form Action Buttons */}
              <div className="pt-3 border-t border-stone-100 dark:border-stone-800 flex flex-col sm:flex-row gap-3">
                <button
                  type="submit"
                  disabled={isSaving}
                  id="save-farm-profile-btn"
                  className="flex-1 py-3.5 px-6 bg-green-700 hover:bg-green-800 active:scale-[0.99] text-white font-bold text-sm rounded-2xl shadow-md transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  {isSaving ? (
                    <>
                      <ArrowPathIcon className="w-4 h-4 animate-spin" />
                      <span>{isKannada ? 'ಉಳಿಸಲಾಗುತ್ತಿದೆ...' : 'Saving Farm Profile...'}</span>
                    </>
                  ) : (
                    <>
                      <CheckCircleIcon className="w-5 h-5" />
                      <span>{isKannada ? 'ಪ್ರೊಫೈಲ್ ಉಳಿಸಿ' : 'Save Farm Profile'}</span>
                    </>
                  )}
                </button>

                {farmProfile && (
                  <button
                    type="button"
                    onClick={handleCancel}
                    disabled={isSaving}
                    id="cancel-farm-profile-btn"
                    className="py-3.5 px-6 bg-stone-100 dark:bg-stone-800 hover:bg-stone-200 dark:hover:bg-stone-700 text-stone-700 dark:text-stone-300 font-bold text-sm rounded-2xl transition-all cursor-pointer"
                  >
                    {isKannada ? 'ರದ್ದುಮಾಡಿ' : 'Cancel'}
                  </button>
                )}
              </div>
            </div>
          </form>
        ) : (
          /* View Mode - Saved Profile Display */
          <div className="space-y-6" id="farm-profile-view">
            {/* Hero Card */}
            <div className="bg-white dark:bg-stone-900 rounded-3xl p-6 sm:p-7 border border-stone-200 dark:border-stone-800 shadow-sm relative overflow-hidden">
              <div className="absolute top-0 right-0 w-36 h-36 bg-green-500/10 rounded-full blur-2xl pointer-events-none" />
              
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-stone-100 dark:border-stone-800">
                <div className="space-y-1">
                  <span className="text-[10px] font-black uppercase tracking-widest text-green-700 dark:text-green-400">
                    {isKannada ? 'ನೋಂದಾಯಿತ ಜಮೀನು' : 'Registered Farm Profile'}
                  </span>
                  <h2 className="text-2xl font-black text-stone-900 dark:text-white tracking-tight">
                    {farmProfile.farmerName}
                  </h2>
                  <p className="text-xs text-stone-500 dark:text-stone-400 flex items-center gap-1.5 font-medium">
                    <MapPinIcon className="w-4 h-4 text-green-600 shrink-0" />
                    <span>{farmProfile.village}, {farmProfile.taluk}, {farmProfile.district}, {farmProfile.state}</span>
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  {profileSource === 'cache' && (
                    <span id="badge-farm-profile-cached" className="flex items-center gap-1 text-[11px] font-bold px-2.5 py-1 rounded-full bg-amber-100 dark:bg-amber-950/70 text-amber-800 dark:text-amber-300 border border-amber-300 dark:border-amber-800">
                      <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse" />
                      <span>{isKannada ? 'ಸ್ಥಳೀಯ ಸಂಗ್ರಹ (ಆಫ್‌ಲೈನ್)' : 'Offline Cache (Local)'}</span>
                    </span>
                  )}
                  <span className="px-3 py-1 rounded-full bg-green-100 dark:bg-green-950/60 text-green-800 dark:text-green-300 text-xs font-black border border-green-200 dark:border-green-800">
                    {farmProfile.crop}
                  </span>
                </div>
              </div>

              {/* Grid of Key Farm Parameters */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5 pt-5">
                <div className="p-3.5 rounded-2xl bg-stone-50 dark:bg-stone-950 border border-stone-200/60 dark:border-stone-800/80">
                  <span className="text-[10px] text-stone-400 uppercase font-black tracking-wider block mb-1">
                    {isKannada ? 'ವಿಸ್ತೀರ್ಣ' : 'Farm Area'}
                  </span>
                  <p className="text-sm font-black text-stone-900 dark:text-white">
                    {farmProfile.farmArea}
                  </p>
                </div>

                <div className="p-3.5 rounded-2xl bg-stone-50 dark:bg-stone-950 border border-stone-200/60 dark:border-stone-800/80">
                  <span className="text-[10px] text-stone-400 uppercase font-black tracking-wider block mb-1">
                    {isKannada ? 'ಬೆಳೆಯ ವಯಸ್ಸು' : 'Crop Age'}
                  </span>
                  <p className="text-sm font-black text-stone-900 dark:text-white">
                    {farmProfile.cropAge}
                  </p>
                </div>

                <div className="p-3.5 rounded-2xl bg-stone-50 dark:bg-stone-950 border border-stone-200/60 dark:border-stone-800/80">
                  <span className="text-[10px] text-stone-400 uppercase font-black tracking-wider block mb-1">
                    {isKannada ? 'ನೀರಾವರಿ' : 'Irrigation'}
                  </span>
                  <p className="text-sm font-black text-stone-900 dark:text-white truncate" title={farmProfile.irrigationType}>
                    {farmProfile.irrigationType}
                  </p>
                </div>

                <div className="p-3.5 rounded-2xl bg-stone-50 dark:bg-stone-950 border border-stone-200/60 dark:border-stone-800/80">
                  <span className="text-[10px] text-stone-400 uppercase font-black tracking-wider block mb-1">
                    {isKannada ? 'ಸ್ಥಳೀಯ ತಾಲೂಕು' : 'Taluk'}
                  </span>
                  <p className="text-sm font-black text-stone-900 dark:text-white truncate">
                    {farmProfile.taluk}
                  </p>
                </div>
              </div>

              {/* Optional Sections if Available */}
              {(farmProfile.soilInfo || farmProfile.notes) && (
                <div className="mt-5 pt-5 border-t border-stone-100 dark:border-stone-800 space-y-3">
                  {farmProfile.soilInfo && (
                    <div className="p-3.5 rounded-2xl bg-amber-50/60 dark:bg-amber-950/20 border border-amber-200/50 dark:border-amber-900/40">
                      <span className="text-[10px] text-amber-800 dark:text-amber-300 font-black uppercase tracking-wider block mb-0.5">
                        🧪 {isKannada ? 'ಮಣ್ಣಿನ ವಿವರ (Soil Info)' : 'Soil Information'}
                      </span>
                      <p className="text-xs text-stone-700 dark:text-stone-300 font-medium leading-relaxed">
                        {farmProfile.soilInfo}
                      </p>
                    </div>
                  )}

                  {farmProfile.notes && (
                    <div className="p-3.5 rounded-2xl bg-stone-50 dark:bg-stone-950 border border-stone-200/60 dark:border-stone-800/80">
                      <span className="text-[10px] text-stone-500 dark:text-stone-400 font-black uppercase tracking-wider block mb-0.5">
                        📝 {isKannada ? 'ಹೆಚ್ಚುವರಿ ಟಿಪ್ಪಣಿಗಳು' : 'Farm Notes'}
                      </span>
                      <p className="text-xs text-stone-700 dark:text-stone-300 font-medium leading-relaxed">
                        {farmProfile.notes}
                      </p>
                    </div>
                  )}
                </div>
              )}

              {/* Footer Timestamp & Action */}
              <div className="mt-5 pt-4 border-t border-stone-100 dark:border-stone-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <p className="text-[11px] text-stone-400">
                  {isKannada ? 'ಕೊನೆಯ ನವೀಕರಣ: ' : 'Last Updated: '}
                  {farmProfile.updatedAt ? new Date(farmProfile.updatedAt).toLocaleDateString() : 'Recent'}
                </p>

                <button
                  onClick={() => setIsEditing(true)}
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-2 bg-stone-100 dark:bg-stone-800 hover:bg-stone-200 dark:hover:bg-stone-700 text-stone-800 dark:text-stone-200 text-xs font-bold rounded-xl transition-all cursor-pointer"
                >
                  <PencilSquareIcon className="w-4 h-4" />
                  <span>{isKannada ? 'ವಿವರ ತಿದ್ದುಪಡಿ ಮಾಡಿ' : 'Edit Profile'}</span>
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
      )}

      {/* Persistent Bottom Navigation on Mobile */}
      <div className="fixed bottom-0 left-0 right-0 py-2.5 z-40 bg-gradient-to-t from-stone-50 dark:from-stone-950 to-transparent pointer-events-none">
        <div className="pointer-events-auto max-w-md mx-auto px-4">
          <BottomNavigation activeTab={activeTab} setActiveTab={setActiveTab} isKannada={isKannada} />
        </div>
      </div>
    </div>
  );
};
