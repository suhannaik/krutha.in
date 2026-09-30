import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  MagnifyingGlassIcon, 
  MicrophoneIcon, 
  SparklesIcon, 
  DocumentTextIcon, 
  CheckIcon, 
  XMarkIcon,
  InformationCircleIcon,
  ArrowRightIcon,
  AcademicCapIcon,
  CurrencyRupeeIcon,
  GlobeAltIcon,
  CameraIcon
} from '@heroicons/react/24/outline';
import { FarmerProfile } from '../types';
import { BottomNavigation } from './BottomNavigation';

interface Scheme {
  id: string;
  title: string;
  subtitle: string;
  benefits: string;
  details: string;
  eligibility: string[];
  howToApply: string[];
  category: 'direct-benefit' | 'irrigation' | 'insurance' | 'credit' | 'machinery' | 'organic' | 'solar';
  tag: string;
}

const TOP_SCHEMES: Scheme[] = [
  {
    id: 'pm-kisan',
    title: 'PM-KISAN',
    subtitle: 'Pradhan Mantri Kisan Samman Nidhi',
    benefits: '₹6,000 yearly income support in three equal installments directly into bank accounts.',
    details: 'A Central Sector Scheme to provide income support to all landholding farmers families across the country to enable them to take care of agricultural expenses.',
    eligibility: [
      'All landholder farmer families with cultivable landholding in their names.',
      'Small and marginal farmer families (major focus).'
    ],
    howToApply: [
      'Register on the PM-Kisan Portal (pmkisan.gov.in) using Aadhaar Number.',
      'Provide details of land ownership (Khata / Khasra details).',
      'Submit bank account details for direct benefit transfer (DBT).'
    ],
    category: 'direct-benefit',
    tag: 'Direct Cash'
  },
  {
    id: 'pmfby',
    title: 'PM Fasal Bima',
    subtitle: 'Pradhan Mantri Fasal Bima Yojana',
    benefits: 'Low premium (1.5%-2% for food crops, 5% for commercial/horticultural) with full claim payout, safeguarding against crop loss.',
    details: 'A comprehensive crop insurance scheme to provide financial support to farmers suffering crop loss/damage arising out of natural calamities, pests & diseases.',
    eligibility: [
      'All farmers cultivating notified crops in notified areas.',
      'Tenant and sharecropping farmers cultivating in notified areas are also eligible.'
    ],
    howToApply: [
      'Apply online on National Crop Insurance Portal (pmfby.gov.in) or through common service centres (CSC).',
      'Provide crop sowing certificate, land documents, and bank details.',
      'Submit application within 10 days of sowing.'
    ],
    category: 'insurance',
    tag: 'Crop Insurance'
  },
  {
    id: 'kcc',
    title: 'Kisan Credit Card',
    subtitle: 'KCC Loan Scheme',
    benefits: 'Flexible credit loans up to ₹3 Lakhs at low interest rates (effective 4%) for agricultural and auxiliary needs.',
    details: 'Provides timely and hassle-free access to short-term loans for buying seeds, fertilizers, pesticides, animal feed, or for post-harvest requirements.',
    eligibility: [
      'All owner-cultivators, tenant farmers, and sharecroppers.',
      'Self Help Groups (SHGs) or Joint Liability Groups (JLGs) of farmers.'
    ],
    howToApply: [
      'Visit your nearest local commercial bank, cooperative bank, or regional rural bank.',
      'Fill up the KCC application form.',
      'Submit land documents, crop cultivation proof, passport photo, and identity/address proof (Aadhaar/PAN).'
    ],
    category: 'credit',
    tag: 'Low-Interest Loans'
  },
  {
    id: 'pmksy',
    title: 'PM Krishi Sinchayee',
    subtitle: 'Pradhan Mantri Krishi Sinchayee Yojana',
    benefits: 'Up to 55%-80% subsidy for micro-irrigation systems like Drip and Sprinklers ("More crop per drop").',
    details: 'Aims to develop source-creation, distribution, and efficient water management systems to provide protective irrigation to all agricultural farms.',
    eligibility: [
      'Farmers of all category possessing cultivable land.',
      'Members of Cooperative Societies, Self Help Groups, or Water User Associations.'
    ],
    howToApply: [
      'Register on PMKSY/Micro Irrigation portal of your respective State Agriculture Department.',
      'Submit land holding coordinates, electricity connection bill/well detail, and Aadhaar certificate.',
      'An designated officer will inspect the farm and authorize the micro-irrigation layout.'
    ],
    category: 'irrigation',
    tag: 'Micro-Irrigation'
  },
  {
    id: 'soil-health-card',
    title: 'Soil Health Card',
    subtitle: 'Mridha Swasthya Patra yojana',
    benefits: 'Free soil testing and targeted nutrient recommendations tailored to crop choices to reduce input cost by 10-15%.',
    details: 'Allows farmers to understand the nutrient status of their soil (12 key parameters including Nitrogen, Phosphorus, Potassium, Zinc, pH, etc.) and offers direct organic and chemical dosage suggestions.',
    eligibility: [
      'Any farmer residing in India is eligible to have soil samples tested in their village grids.'
    ],
    howToApply: [
      'Submit soil samples to the local agricultural supervisor, village coordinator or block officer.',
      'The sample is tested at a state-approved Soil Testing Lab.',
      'Download your card from the Soil Health Card Portal (soilhealth.dac.gov.in) using your mobile number.'
    ],
    category: 'direct-benefit',
    tag: 'Nutrient Guide'
  },
  {
    id: 'pm-kusum',
    title: 'PM-KUSUM',
    subtitle: 'Urja Suraksha evam Utthaan Mahabhiyan',
    benefits: 'Up to 60% subsidy for installing solar water irrigation pumps and opportunity to sell surplus solar power to grid.',
    details: 'De-dieselises agriculture sector and provides energy security to farmers by installing standalone or grid-connected solar pumps and solar power setups.',
    eligibility: [
      'Individual farmers, cooperative societies, panchayats, and water user associations.',
      'Must have cultivable land with valid water source.'
    ],
    howToApply: [
      'Apply online on the state designated solar implementation agency or State Renewable Energy website.',
      'Provide land registration records, Aadhaar CARD, bank passbook, and minor contribution proof.',
      'Pay 10% farmer share to initiate installation work.'
    ],
    category: 'solar',
    tag: 'Solar Irrigation'
  },
  {
    id: 'smam',
    title: 'SMAM Subsidies',
    subtitle: 'Sub-Mission on Agricultural Mechanization',
    benefits: '40% to 50% cash subsidy on purchases of modern farm machinery (tractors, rotavators, power tillers, reapers).',
    details: 'Increases the reach of farm mechanization especially among small and marginal farmers, and provides custom hiring centers for accessible equipment renting.',
    eligibility: [
      'Small and marginal farmers holding valid land records.',
      'Special preference given to women farmers, Scheduled Castes, and Scheduled Tribes.'
    ],
    howToApply: [
      'Apply on the official machinery subsidy portal (agrimachinery.nic.in) or mobile app.',
      'Submit farm land record details, photo ID, bank passbook, and manufacturer quotation.',
      'Receive pre-approval/release order and purchase the machine to get the direct subsidy transfer.'
    ],
    category: 'machinery',
    tag: 'Tool Subsidy'
  },
  {
    id: 'e-nam',
    title: 'e-NAM Portal',
    subtitle: 'National Agriculture Market',
    benefits: 'Transparent real-time online bidding for crops, higher price discovery, and direct payments to bank accounts across 1000+ mandis.',
    details: 'An electronic trading portal networking existing APMC mandis to create a unified national market for agricultural commodities.',
    eligibility: [
      'Every farmer, commission agent, buyer, or cooperative producing or trading mandi crops.'
    ],
    howToApply: [
      'Register for free on the e-NAM Portal (enam.gov.in) or via the e-NAM Mobile App.',
      'Upload bank account details, land records, and Aadhaar Card.',
      'Bring harvest to e-NAM enabled APMC yard; sample quality testing is performed and online auction bidding commences.'
    ],
    category: 'credit',
    tag: 'Unified Market'
  },
  {
    id: 'pkvy',
    title: 'Paramparagat Krishi',
    subtitle: 'Paramparagat Krishi Vikas Yojana',
    benefits: '₹50,000 per hectare assistance for organic cultivation, cluster-building, inputs organic fertilizer, and marketing.',
    details: 'Promotes organic farming through a cluster approach with PGS (Participatory Guarantee System) certification, improving soil health and organic value chain.',
    eligibility: [
      'Groups/clusters of farmers with contiguous land of at least 20 acres or 50 acres depending on location.',
      'Individual farmers joining localized cluster societies.'
    ],
    howToApply: [
      'Submit request to local Assistant Director of Agriculture or block expansion officer.',
      'Form localized organic cluster block with minimum 20-50 fellow farmers.',
      'Soil validation, PGS organic audits, and direct funding allotments follow approved organic cropping plans.'
    ],
    category: 'organic',
    tag: 'Organic Farming'
  },
  {
    id: 'rkvy',
    title: 'RKVY scheme',
    subtitle: 'Rashtriya Krishi Vikas Yojana',
    benefits: 'Funding assistance for custom farming infrastructure projects, micro-irrigation, cold chain storage, and high-tech horticulture.',
    details: 'Empowers State departments with high flexibility to execute customized agricultural plans and build robust field harvesting networks.',
    eligibility: [
      'Farmer groups, local organic clusters, agricultural entrepreneurs, and individual farmers.'
    ],
    howToApply: [
      'Consult the District Agricultural Officer (DAO) regarding ongoing target programs sub-funded under RKVY.',
      'Submit a detailed project proposal demonstrating crop infrastructure or value-added farming creation.',
      'Post verification, state departments grant financial assistance of 50-60% toward the total build cost.'
    ],
    category: 'direct-benefit',
    tag: 'Infra Grants'
  }
];

interface GovtSchemesProps {
  profile: FarmerProfile;
  onNavigateToChat: (query: string) => void;
  activeTab: 'chat' | 'mandi' | 'schemes';
  setActiveTab: (tab: 'chat' | 'mandi' | 'schemes') => void;
}

export const GovtSchemes: React.FC<GovtSchemesProps> = ({ 
  profile, 
  onNavigateToChat,
  activeTab,
  setActiveTab
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedScheme, setSelectedScheme] = useState<Scheme | null>(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiResponse, setAiResponse] = useState<string | null>(null);
  const [speechSynthesisActive, setSpeechSynthesisActive] = useState(false);

  // Eligibility Calculator state
  const [showEligibilityCalc, setShowEligibilityCalc] = useState(false);
  const [calcScheme, setCalcScheme] = useState<Scheme | null>(null);
  const [landOwned, setLandOwned] = useState('');
  const [farmerState, setFarmerState] = useState('');
  const [cropType, setCropType] = useState('');
  const [calcResult, setCalcResult] = useState<any>(null);

  // Speech Recognition state
  const [isListening, setIsListening] = useState(false);
  const [voiceFeedback, setVoiceFeedback] = useState<string | null>(null);

  // Scheme Document/Photo Upload state
  const [schemeImage, setSchemeImage] = useState<string | null>(null);
  const [isAnalyzingImage, setIsAnalyzingImage] = useState(false);
  const imageInputRef = React.useRef<HTMLInputElement>(null);

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    
    setIsAnalyzingImage(true);
    setAiResponse(null);
    const reader = new FileReader();
    reader.onloadend = async () => {
      const base64String = reader.result as string;
      setSchemeImage(base64String);
      setSearchQuery("Scanned Document");
      
      try {
        const res = await fetch('/api/ai/chat', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            query: "Analyze this image/document scan of a government document, certificate, or farming asset. Tell me which central or state agricultural schemes are applicable to this, how to register, and what benefits the farmer can receive.",
            imageBase64: base64String,
            profile,
          })
        });
        if (res.ok) {
          const data = await res.json();
          setAiResponse(data.text);
        } else {
          setAiResponse("Could not analyze the document. Please ensure it is a clear picture of a scheme leaflet or farm certificate.");
        }
      } catch (err) {
        setAiResponse("Connection error while analyzing document. Please try again.");
      } finally {
        setIsAnalyzingImage(false);
      }
    };
    reader.readAsDataURL(file);
  };

  // Speech recognition setup (native web speech)
  const handleVoiceSearch = () => {
    if (typeof window !== 'undefined' && ('SpeechRecognition' in window || 'webkitSpeechRecognition' in window)) {
      const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
      const rec = new SpeechRecognition();
      rec.continuous = false;
      rec.interimResults = false;
      rec.lang = profile.language === 'Hindi' ? 'hi-IN' : 'en-IN';

      rec.onstart = () => {
        setIsListening(true);
      };

      rec.onresult = (event: any) => {
        const transcript = event.results[0][0].transcript;
        setSearchQuery(transcript);
        setIsListening(false);
      };

      rec.onerror = (e: any) => {
        console.error('Speech error', e);
        setIsListening(false);
      };

      rec.onend = () => {
        setIsListening(false);
      };

      rec.start();
    } else {
      setVoiceFeedback(profile.language === 'Kannada' ? 'ಈ ಬ್ರೌಸರ್‌ನಲ್ಲಿ ಧ್ವನಿ ಹುಡುಕಾಟ ಬೆಂಬಲಿತವಾಗಿಲ್ಲ.' : 'Speech recognition is not supported on this browser.');
    }
  };

  const handleAISearch = async (query: string) => {
    if (!query.trim() && !schemeImage) return;
    setAiLoading(true);
    setAiResponse(null);
    try {
      const res = await fetch('/api/ai/chat', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          query: schemeImage
            ? `Analyze this image/document scan along with query: "${query || 'Identify scheme eligibility'}". Tell me which central or state agricultural schemes are applicable, how to register, and what benefits the farmer can receive.`
            : `Find detailed government farming schemes or benefits matching: "${query}". Tell me who can apply, exact benefits, required documents, and where to apply.`,
          imageBase64: schemeImage || undefined,
          profile,
        }),
      });
      if (res.ok) {
        const data = await res.json();
        setAiResponse(data.text);
      } else {
        setAiResponse("Sorry, I could not query state scheme catalog right now. Try PM-KISAN, PMFBY details or ask Guru Search.");
      }
    } catch (e) {
      setAiResponse("Failed to establish secure AI portal. Please check your internet or retry.");
    } finally {
      setAiLoading(false);
    }
  };

  const handleSpeak = (text: string) => {
    if (speechSynthesisActive) {
      window.speechSynthesis.cancel();
      setSpeechSynthesisActive(false);
      return;
    }

    if ('speechSynthesis' in window) {
      // Clean up markdown markers before speaking
      const cleaned = text.replace(/[*#`[\]()]/g, '');
      const utterance = new SpeechSynthesisUtterance(cleaned);
      utterance.lang = profile.language === 'Hindi' ? 'hi-IN' : 'en-IN';
      utterance.onend = () => setSpeechSynthesisActive(false);
      utterance.onerror = () => setSpeechSynthesisActive(false);
      window.speechSynthesis.speak(utterance);
      setSpeechSynthesisActive(true);
    } else {
      setVoiceFeedback(profile.language === 'Kannada' ? 'ಈ ಬ್ರೌಸರ್‌ನಲ್ಲಿ ಪಠ್ಯದಿಂದ ಧ್ವನಿ ಬೆಂಬಲಿತವಾಗಿಲ್ಲ.' : 'Text-to-speech is not supported in your browser.');
    }
  };

  const calculateEligibility = (scheme: Scheme) => {
    setCalcScheme(scheme);
    setShowEligibilityCalc(true);
    setCalcResult(null);
  };

  const handleEvaluateEligibility = (e: React.FormEvent) => {
    e.preventDefault();
    if (!calcScheme) return;

    const land = parseFloat(landOwned) || 0;
    let eligible = true;
    let reason = "You fulfill all basic requirements for this scheme!";

    if (calcScheme.id === 'pm-kisan') {
      if (land <= 0) {
        eligible = false;
        reason = "Cultivable land registry ownership is required for PM-KISAN database matching.";
      }
    } else if (calcScheme.id === 'smam') {
      if (land > 5) {
        reason = "Eligible, but please note that small/marginal farmers (under 5 acres) receive the highest sub-mechanization grants (up to 50%).";
      }
    }

    setCalcResult({
      eligible,
      reason,
      state: farmerState,
      crop: cropType,
      land
    });
  };

  const filteredSchemes = TOP_SCHEMES.filter(scheme => {
    const q = searchQuery.toLowerCase();
    return (
      scheme.title.toLowerCase().includes(q) ||
      scheme.subtitle.toLowerCase().includes(q) ||
      scheme.benefits.toLowerCase().includes(q) ||
      scheme.details.toLowerCase().includes(q) ||
      scheme.tag.toLowerCase().includes(q)
    );
  });

  return (
    <div className="h-full flex flex-col bg-[#F8F9F5] dark:bg-stone-950 p-3 sm:p-6 overflow-y-auto overflow-x-hidden font-outfit select-none">
      
      {/* Header Info */}
      <div className="mb-4 sm:mb-6 text-center sm:text-left">
        <motion.span 
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          className="px-4 py-1.5 rounded-full bg-green-100 text-green-900 dark:bg-green-950 dark:text-green-300 text-xs font-black uppercase tracking-widest inline-block shadow-sm mb-3"
        >
          Government Farming Schemes
        </motion.span>
        <h2 className="text-2xl sm:text-3xl font-black text-stone-900 dark:text-white leading-tight tracking-tight">
          Bharat Agricultural Schemes Portal
        </h2>
        <p className="text-stone-500 dark:text-stone-400 font-medium text-xs sm:text-sm mt-1">
          Explore, calculate eligibility, and instant application guides. Powered by Soil Health integration.
        </p>
      </div>

      {/* Sketch 2 Layout: Suggest the top 10 most useful schemes on top of the search */}
      <div className="mb-6">
        <div className="flex items-center justify-between mb-3 px-1">
          <h3 className="text-xs font-black uppercase tracking-widest text-[#15803d] dark:text-green-400 flex items-center gap-1.5">
            <SparklesIcon className="w-4 h-4 animate-pulse" />
            Top 10 Farmer-Beneficial Schemes
          </h3>
          <span className="text-[10px] text-stone-400 dark:text-stone-500 font-bold uppercase tracking-wider">
            Scroll swipe →
          </span>
        </div>

        {/* Scrollable Horizontal Row of tall rounded capsules matching Sketch 2 */}
        <div className="flex flex-nowrap overflow-x-auto gap-3 sm:gap-4 pb-3 scrollbar-hide snap-x select-none max-w-full">
          {TOP_SCHEMES.map((scheme, index) => (
            <motion.div
              key={scheme.id}
              whileHover={{ y: -6, scale: 1.02 }}
              onClick={() => setSelectedScheme(scheme)}
              className="snap-start shrink-0 w-[240px] sm:w-[260px] bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-[32px] p-5 shadow-md dark:shadow-stone-950 hover:shadow-xl transition-all cursor-pointer flex flex-col justify-between"
            >
              <div className="space-y-3">
                <div className="flex justify-between items-start">
                  <span className="text-[10px] font-black uppercase bg-green-50 text-green-700 dark:bg-green-950/50 dark:text-green-300 px-3 py-1 rounded-full border border-green-100 dark:border-green-900">
                    {scheme.tag}
                  </span>
                  <span className="text-[10px] font-black font-mono text-stone-300 dark:text-stone-600">
                    #{index + 1}
                  </span>
                </div>
                <div>
                  <h4 className="text-xl font-black text-stone-900 dark:text-white leading-none">
                    {scheme.title}
                  </h4>
                  <p className="text-[11px] text-stone-400 dark:text-stone-400 font-bold tracking-tight mt-1 truncate">
                    {scheme.subtitle}
                  </p>
                </div>
                <p className="text-xs font-medium text-stone-600 dark:text-stone-300 line-clamp-3 leading-relaxed">
                  {scheme.benefits}
                </p>
              </div>

              <div className="pt-4 border-t border-stone-100 dark:border-stone-800 mt-4 flex items-center justify-between text-xs font-black text-[#15803d] dark:text-green-400">
                <span className="uppercase tracking-widest text-[10px]">Details & Apply</span>
                <ArrowRightIcon className="w-4 h-4 hover:translate-x-1 transition-transform" />
              </div>
            </motion.div>
          ))}
        </div>
      </div>

      {/* Three Button Bottom Navigation Bar - Rendered ABOVE the search bar as requested to prevent overlap */}
      <div className="w-full py-4 shrink-0">
        <BottomNavigation 
          activeTab={activeTab} 
          setActiveTab={setActiveTab} 
          isKannada={profile?.language === 'Kannada'}
        />
      </div>

      {/* Sketch 2 Layout: "give the space to search farmer there scheme" */}
      <div className="space-y-4">
        <h3 className="text-xs font-black uppercase tracking-widest text-stone-500 dark:text-stone-400 ml-1">
          Search All Schemes & Verify Eligibility
        </h3>

        {/* Search Input Bar (Identical Layout to Sketch 2) with Mic icon & Send action */}
        <div className="flex items-center gap-1 sm:gap-2 bg-white dark:bg-stone-900 border-2 border-stone-900 dark:border-stone-800 rounded-full py-1 px-1.5 sm:px-3 focus-within:ring-4 focus-within:ring-green-100 shadow-md max-w-full">
          <MagnifyingGlassIcon className="w-5 h-5 text-stone-400 shrink-0 ml-1.5" />
          
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search crop, state or custom scheme..."
            className="flex-1 min-w-0 bg-transparent py-2.5 sm:py-4 px-1 sm:px-2 text-stone-800 dark:text-stone-100 placeholder:text-stone-400 dark:placeholder:text-stone-500 outline-none font-bold text-xs sm:text-base"
          />

          {/* Hidden File Input for Scheme/Document Scan */}
          <input 
            type="file"
            ref={imageInputRef}
            onChange={handleImageUpload}
            className="hidden"
            accept="image/*"
          />

          {/* Thumbnail preview of scanned scheme document */}
          {schemeImage && (
            <div className="relative shrink-0 flex items-center bg-stone-100 dark:bg-stone-800 p-1 rounded-lg border border-stone-200 dark:border-stone-700">
              <img src={schemeImage} alt="Scanned Document" className="h-8 w-8 sm:h-10 sm:w-10 object-cover rounded shadow-inner" />
              <button 
                onClick={() => setSchemeImage(null)}
                className="absolute -top-1.5 -right-1.5 bg-red-500 text-white rounded-full w-4 h-4 flex items-center justify-center text-[10px] font-black shadow-md cursor-pointer"
              >
                ×
              </button>
            </div>
          )}

          {/* Camera Scan Trigger button */}
          <button
            onClick={() => imageInputRef.current?.click()}
            className="p-1.5 sm:p-2 text-stone-400 hover:text-green-700 hover:bg-stone-100 dark:hover:bg-stone-800 rounded-full transition-colors shrink-0"
            title="Scan government scheme leaflet/certificate"
          >
            <CameraIcon className="w-5 h-5 sm:w-6 sm:h-6" />
          </button>

          {/* Voice Search (Mic Icon) matching Sketch 2 */}
          <button
            onClick={handleVoiceSearch}
            className={`p-1.5 sm:p-2 rounded-full transition-colors shrink-0 ${isListening ? 'bg-red-100 text-red-600 font-bold animate-pulse' : 'text-stone-400 hover:text-green-700 hover:bg-stone-100 dark:hover:bg-stone-800'}`}
            title="Search using Voice assistance"
          >
            <MicrophoneIcon className="w-5 h-5 sm:w-6 sm:h-6" />
          </button>

          {/* Search Trigger (Send icon) matching Sketch 2 */}
          <button 
            onClick={() => handleAISearch(searchQuery)}
            disabled={aiLoading || isAnalyzingImage}
            className="w-9 h-9 sm:w-11 sm:h-11 bg-stone-950 dark:bg-green-700 text-white rounded-full flex items-center justify-center hover:bg-stone-800 active:scale-95 transition-transform shrink-0"
          >
            {aiLoading || isAnalyzingImage ? (
              <div className="w-4 h-4 sm:w-5 sm:h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
            ) : (
              <ArrowRightIcon className="w-4 h-4 sm:w-5 sm:h-5" />
            )}
          </button>
        </div>

        {voiceFeedback && (
          <div 
            role="alert"
            aria-live="assertive"
            className="p-3 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900 rounded-2xl flex items-center justify-between text-xs text-amber-800 dark:text-amber-300"
          >
            <span>{voiceFeedback}</span>
            <button 
              type="button"
              onClick={() => setVoiceFeedback(null)} 
              aria-label={profile.language === 'Kannada' ? 'ದೋಷ ಸಂದೇಶ ಮುಚ್ಚಿ' : 'Dismiss message'}
              className="text-amber-600 hover:text-amber-800 min-h-[44px] min-w-[44px] flex items-center justify-center p-1 font-bold cursor-pointer"
            >
              ✕
            </button>
          </div>
        )}

        {/* Dynamic Client search matching or AI results panel */}
        <div className="space-y-4">
          {searchQuery && filteredSchemes.length > 0 && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {filteredSchemes.map(sch => (
                <div 
                  key={sch.id}
                  onClick={() => setSelectedScheme(sch)}
                  className="bg-white dark:bg-stone-900 hover:bg-stone-50 p-4 rounded-3xl border border-stone-200 dark:border-stone-800 shadow-sm cursor-pointer flex items-start gap-4 transition-all"
                >
                  <div className="p-3 bg-green-50 dark:bg-green-950/50 rounded-2xl text-green-700 dark:text-green-300">
                    <DocumentTextIcon className="w-6 h-6" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <h5 className="font-black text-stone-900 dark:text-white text-base truncate">{sch.title}</h5>
                    <p className="text-xs text-stone-400 font-bold truncate">{sch.subtitle}</p>
                    <p className="text-xs text-stone-600 dark:text-stone-300 font-medium mt-1 line-clamp-2">{sch.benefits}</p>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* AI Search Response Panel */}
          <AnimatePresence>
            {aiResponse && (
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 10 }}
                className="bg-stone-900 dark:bg-stone-900 dark:border dark:border-stone-850 text-stone-100 p-6 rounded-[32px] shadow-xl relative space-y-4"
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <SparklesIcon className="w-5 h-5 text-yellow-400 animate-pulse" />
                    <span className="text-xs font-black uppercase tracking-widest text-[#15803d]">AI Guru Search Result</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => handleSpeak(aiResponse)}
                      className={`p-2 rounded-full border border-stone-700 text-stone-300 hover:text-white hover:bg-stone-800 text-xs flex items-center gap-1 ${speechSynthesisActive ? 'bg-green-700 text-white animate-pulse' : ''}`}
                    >
                      <MicrophoneIcon className="w-4 h-4" />
                      {speechSynthesisActive ? 'Stop' : 'Listen'}
                    </button>
                    <button 
                      onClick={() => setAiResponse(null)}
                      className="p-1.5 rounded-full hover:bg-stone-800 text-stone-400 hover:text-white"
                    >
                      <XMarkIcon className="w-5 h-5" />
                    </button>
                  </div>
                </div>
                <div className="text-sm font-medium leading-relaxed pr-2 overflow-x-auto whitespace-pre-wrap dark:text-stone-200">
                  {aiResponse}
                </div>
                <div className="pt-3 border-t border-stone-805 flex justify-end gap-2">
                  <button
                    onClick={() => onNavigateToChat(searchQuery)}
                    className="px-5 py-2.5 bg-green-700 text-white rounded-full text-xs font-black uppercase tracking-[0.1em] hover:bg-green-600 active:scale-95 transition-all"
                  >
                    Open in main Chat with Guru
                  </button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {!searchQuery && (
            <div className="bg-white dark:bg-stone-900 rounded-[32px] p-6 text-center border border-stone-100 dark:border-stone-800 shadow-inner">
              <InformationCircleIcon className="w-10 h-10 text-[#15803d] dark:text-green-500 mx-auto mb-3" />
              <h5 className="font-black text-stone-900 dark:text-white text-base">Not sure which scheme to apply?</h5>
              <p className="text-xs text-stone-500 dark:text-stone-400 font-medium max-w-sm mx-auto mt-1 leading-relaxed">
                Type your concern (e.g. "I lost crop due to rain in MP" or "need solar subsidy for diesel pump") above, and AI Guru will fetch state of the art results instantly.
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Details & Action overlays for Indian Agricultural Schemes */}
      <AnimatePresence>
        {selectedScheme && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-stone-900/60 backdrop-blur-sm z-[100] flex items-center justify-center p-4"
          >
            <motion.div
              initial={{ scale: 0.95, y: 20 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.95, y: 20 }}
              className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-[40px] max-w-lg w-full max-h-[85vh] overflow-y-auto shadow-2xl p-6 sm:p-8 space-y-6 scrollbar-hide relative"
            >
              <button
                onClick={() => setSelectedScheme(null)}
                className="absolute top-5 right-5 p-2 bg-stone-100 hover:bg-stone-200 dark:bg-stone-800 dark:hover:bg-stone-700 text-stone-500 dark:text-stone-300 rounded-full transition-colors"
              >
                <XMarkIcon className="w-5 h-5" />
              </button>

              <div className="space-y-2">
                <span className="px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-widest bg-green-50 dark:bg-green-950 text-[#15803d] dark:text-green-300 border border-green-100 dark:border-green-800">
                  {selectedScheme.tag}
                </span>
                <h3 className="text-2xl sm:text-3xl font-black text-stone-900 dark:text-white leading-tight mt-1">
                  {selectedScheme.title}
                </h3>
                <p className="text-xs sm:text-sm font-bold text-stone-400 dark:text-stone-500">
                  {selectedScheme.subtitle}
                </p>
              </div>

              {/* Crop details */}
              <div className="bg-[#F8F9F5] dark:bg-stone-950 p-5 rounded-3xl border border-stone-100 dark:border-stone-800 space-y-2">
                <h4 className="text-xs font-black uppercase text-[#15803d] tracking-wider flex items-center gap-1">
                  <CurrencyRupeeIcon className="w-4 h-4" />
                  Primary Benefit & Support
                </h4>
                <p className="text-sm font-bold text-stone-800 dark:text-stone-200 leading-relaxed">
                  {selectedScheme.benefits}
                </p>
              </div>

              {/* Details explanation */}
              <div className="space-y-2">
                <h4 className="text-xs font-black uppercase text-stone-500 tracking-wider">About Scheme</h4>
                <p className="text-xs sm:text-sm font-medium text-stone-600 dark:text-stone-400 leading-relaxed">
                  {selectedScheme.details}
                </p>
              </div>

              {/* Required Eligibility list */}
              <div className="space-y-3">
                <h4 className="text-xs font-black uppercase text-stone-500 tracking-wider flex items-center gap-1.5">
                  <AcademicCapIcon className="w-4 h-4 text-green-700 dark:text-green-400" />
                  Who is Eligible
                </h4>
                <ul className="space-y-2">
                  {selectedScheme.eligibility.map((el, idx) => (
                    <li key={idx} className="flex gap-2.5 items-start text-xs sm:text-sm font-medium text-stone-600 dark:text-stone-300">
                      <CheckIcon className="w-4 h-4 text-green-600 mt-0.5 shrink-0" />
                      <span>{el}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {/* How to Apply list */}
              <div className="space-y-3">
                <h4 className="text-xs font-black uppercase text-stone-500 tracking-wider flex items-center gap-1.5">
                  <GlobeAltIcon className="w-4 h-4 text-green-700 dark:text-green-400" />
                  Step-by-step Application Guide
                </h4>
                <ol className="space-y-2">
                  {selectedScheme.howToApply.map((step, idx) => (
                    <li key={idx} className="flex gap-3 items-start text-xs sm:text-sm font-medium text-stone-600 dark:text-stone-300">
                      <span className="w-5 h-5 rounded-full bg-green-100 dark:bg-green-950 text-[#15803d] dark:text-green-300 flex items-center justify-center font-bold text-[10px] shrink-0 mt-0.5">
                        {idx + 1}
                      </span>
                      <span>{step}</span>
                    </li>
                  ))}
                </ol>
              </div>

              <div className="pt-4 border-t border-stone-100 dark:border-stone-800 grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => calculateEligibility(selectedScheme)}
                  className="py-3 bg-stone-100 dark:bg-stone-800 hover:bg-stone-200 dark:hover:bg-stone-700 text-stone-800 dark:text-white rounded-2xl text-xs font-black uppercase tracking-widest transition-colors"
                >
                  Check My Eligibility
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onNavigateToChat(`Provide eligibility and explain steps in native language for scheme: ${selectedScheme.title}`);
                    setSelectedScheme(null);
                  }}
                  className="py-3 bg-green-700 text-white hover:bg-green-800 rounded-2xl text-xs font-black uppercase tracking-widest shadow-lg transition-transform active:scale-95"
                >
                  Ask Guru Chat
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Eligibility Calculator Modal */}
      <AnimatePresence>
        {showEligibilityCalc && calcScheme && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-stone-900/60 backdrop-blur-sm z-[110] flex items-center justify-center p-4"
          >
            <motion.div
              initial={{ scale: 0.95, y: 20 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.95, y: 20 }}
              className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-[40px] max-w-sm w-full p-6 sm:p-8 space-y-6 relative"
            >
              <button
                onClick={() => setShowEligibilityCalc(false)}
                className="absolute top-5 right-5 p-2 bg-stone-100 hover:bg-stone-200 dark:bg-stone-800 dark:hover:bg-stone-700 text-stone-500 dark:text-stone-300 rounded-full transition-colors"
              >
                <XMarkIcon className="w-5 h-5" />
              </button>

              <div>
                <h4 className="text-xl font-black text-stone-900 dark:text-white">Eligibility Check</h4>
                <p className="text-xs text-stone-400 font-bold mt-1 uppercase tracking-wider">{calcScheme.title}</p>
              </div>

              <form onSubmit={handleEvaluateEligibility} className="space-y-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-black text-stone-500 uppercase tracking-wider">Your State / UT</label>
                  <input
                    type="text"
                    required
                    value={farmerState}
                    onChange={(e) => setFarmerState(e.target.value)}
                    placeholder="e.g. Karnataka / ಕರ್ನಾಟಕ"
                    className="w-full px-4 py-3 bg-stone-50 dark:bg-stone-950 border border-stone-200 dark:border-stone-850 rounded-2xl outline-none focus:ring-2 focus:ring-green-400 text-sm font-bold text-stone-800 dark:text-stone-100"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-black text-stone-500 uppercase tracking-wider">Land Owned (in Acres)</label>
                  <input
                    type="number"
                    inputMode="decimal"
                    step="0.1"
                    required
                    value={landOwned}
                    onChange={(e) => setLandOwned(e.target.value)}
                    placeholder="e.g. 2.5"
                    className="w-full px-4 py-3 bg-stone-50 dark:bg-stone-950 border border-stone-200 dark:border-stone-850 rounded-2xl outline-none focus:ring-2 focus:ring-green-400 text-sm font-bold text-stone-800 dark:text-stone-100"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-black text-stone-500 uppercase tracking-wider">Primary Crops Cultivated</label>
                  <input
                    type="text"
                    required
                    value={cropType}
                    onChange={(e) => setCropType(e.target.value)}
                    placeholder="e.g. Arecanut, Paddy, Coffee / ಅಡಿಕೆ, ಭತ್ತ, ಕಾಫಿ"
                    className="w-full px-4 py-3 bg-stone-50 dark:bg-stone-950 border border-stone-200 dark:border-stone-850 rounded-2xl outline-none focus:ring-2 focus:ring-green-400 text-sm font-bold text-stone-800 dark:text-stone-100"
                  />
                </div>

                <button
                  type="submit"
                  className="w-full py-4 bg-[#15803d] text-white rounded-2xl font-black uppercase text-xs tracking-widest shadow-lg hover:bg-green-700 transition-colors"
                >
                  Verify Now
                </button>
              </form>

              {calcResult && (
                <div className={`p-4 rounded-2xl border ${calcResult.eligible ? 'bg-green-50 border-green-200 dark:bg-green-950/20 dark:border-green-900/50' : 'bg-red-50 border-red-200 dark:bg-red-950/20 dark:border-red-900/50'} space-y-1`}>
                  <p className={`text-sm font-black uppercase tracking-wider ${calcResult.eligible ? 'text-green-700 dark:text-green-400' : 'text-red-700 dark:text-red-400'}`}>
                    {calcResult.eligible ? '✔ eligible' : '✘ review required'}
                  </p>
                  <p className="text-xs text-stone-600 dark:text-stone-300 font-medium leading-relaxed">
                    {calcResult.reason}
                  </p>
                </div>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Bottom Navigation */}
      {activeTab && setActiveTab && (
        <div className="w-full py-4 shrink-0">
          <BottomNavigation activeTab={activeTab} setActiveTab={setActiveTab} isKannada={profile?.language === 'Kannada'} />
        </div>
      )}

    </div>
  );
};
