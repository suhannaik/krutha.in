import React, { useState, useEffect, useMemo, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { useModalAccessibility } from '../src/utils/useModalAccessibility';
import {
  PlusIcon,
  PencilSquareIcon,
  TrashIcon,
  CalendarDaysIcon,
  PhotoIcon,
  CheckCircleIcon,
  ClockIcon,
  EyeIcon,
  ExclamationTriangleIcon,
  ArrowPathIcon,
  XMarkIcon,
  TagIcon,
  DocumentTextIcon,
  WrenchScrewdriverIcon,
  BeakerIcon,
  CheckBadgeIcon,
  MagnifyingGlassIcon,
  FunnelIcon,
  ArrowTopRightOnSquareIcon,
  ChevronRightIcon
} from '@heroicons/react/24/outline';
import { FarmMemory, FarmMemoryEventType, FarmMemoryStatus, FarmProfile, FarmerProfile, User } from '../types';

export type FarmMemoryResultState = 'improved' | 'no_change' | 'worsened' | 'resolved';

interface FarmMemoryProps {
  user: User | null;
  profile: FarmerProfile | null;
  farmProfile: FarmProfile | null;
  onNavigateToProfile?: () => void;
  initialMemoryId?: string | null;
  initialAction?: 'update' | 'view' | null;
  onClearInitialMemory?: () => void;
}

const EVENT_CONFIG: Record<
  FarmMemoryEventType, 
  { en: string; kn: string; bg: string; text: string; border: string; icon: any }
> = {
  problem: {
    en: 'Problem',
    kn: 'ಸಮಸ್ಯೆ',
    bg: 'bg-rose-50 dark:bg-rose-950/40',
    text: 'text-rose-700 dark:text-rose-300',
    border: 'border-rose-200 dark:border-rose-900/60',
    icon: ExclamationTriangleIcon
  },
  observation: {
    en: 'Observation',
    kn: 'ವೀಕ್ಷಣೆ',
    bg: 'bg-sky-50 dark:bg-sky-950/40',
    text: 'text-sky-700 dark:text-sky-300',
    border: 'border-sky-200 dark:border-sky-900/60',
    icon: EyeIcon
  },
  treatment: {
    en: 'Treatment',
    kn: 'ಉಪಚಾರ / ಔಷಧಿ',
    bg: 'bg-emerald-50 dark:bg-emerald-950/40',
    text: 'text-emerald-700 dark:text-emerald-300',
    border: 'border-emerald-200 dark:border-emerald-900/60',
    icon: BeakerIcon
  },
  action: {
    en: 'Action Taken',
    kn: 'ಕೈಗೊಂಡ ಕ್ರಮ',
    bg: 'bg-amber-50 dark:bg-amber-950/40',
    text: 'text-amber-700 dark:text-amber-300',
    border: 'border-amber-200 dark:border-amber-900/60',
    icon: WrenchScrewdriverIcon
  },
  'follow-up': {
    en: 'Follow-Up',
    kn: 'ಫಾಲೋ-ಅಪ್',
    bg: 'bg-purple-50 dark:bg-purple-950/40',
    text: 'text-purple-700 dark:text-purple-300',
    border: 'border-purple-200 dark:border-purple-900/60',
    icon: ClockIcon
  },
  result: {
    en: 'Result',
    kn: 'ಫಲಿತಾಂಶ',
    bg: 'bg-teal-50 dark:bg-teal-950/40',
    text: 'text-teal-700 dark:text-teal-300',
    border: 'border-teal-200 dark:border-teal-900/60',
    icon: CheckBadgeIcon
  }
};

const STATUS_CONFIG: Record<
  FarmMemoryStatus, 
  { en: string; kn: string; badge: string }
> = {
  open: {
    en: 'Open',
    kn: 'ಮುಕ್ತ',
    badge: 'bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border border-amber-300 dark:border-amber-800'
  },
  in_progress: {
    en: 'In Progress',
    kn: 'ಪ್ರಗತಿಯಲ್ಲಿದೆ',
    badge: 'bg-blue-100 dark:bg-blue-950/60 text-blue-800 dark:text-blue-300 border border-blue-300 dark:border-blue-800'
  },
  monitoring: {
    en: 'Monitoring',
    kn: 'ನಿಗಾದಲ್ಲಿದೆ',
    badge: 'bg-purple-100 dark:bg-purple-950/60 text-purple-800 dark:text-purple-300 border border-purple-300 dark:border-purple-800'
  },
  resolved: {
    en: 'Resolved',
    kn: 'ಬಗೆಹರಿದಿದೆ',
    badge: 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-800'
  }
};

const RESULT_CONFIG: Record<
  FarmMemoryResultState,
  { en: string; kn: string; badge: string }
> = {
  improved: {
    en: 'Improved',
    kn: 'ಸುಧಾರಿಸಿದೆ',
    badge: 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-800'
  },
  no_change: {
    en: 'No Change',
    kn: 'ಯಾವುದೇ ಬದಲಾವಣೆ ಇಲ್ಲ',
    badge: 'bg-stone-100 dark:bg-stone-850 text-stone-700 dark:text-stone-300 border border-stone-300 dark:border-stone-700'
  },
  worsened: {
    en: 'Worsened',
    kn: 'ಹೆಚ್ಚಾಗಿದೆ / ಬಿಗಡಾಯಿಸಿದೆ',
    badge: 'bg-rose-100 dark:bg-rose-950/60 text-rose-800 dark:text-rose-300 border border-rose-300 dark:border-rose-800'
  },
  resolved: {
    en: 'Resolved',
    kn: 'ಸಂಪೂರ್ಣ ಬಗೆಹರಿದಿದೆ',
    badge: 'bg-teal-100 dark:bg-teal-950/60 text-teal-800 dark:text-teal-300 border border-teal-300 dark:border-teal-800'
  }
};

const FOLLOW_UP_CONFIG = {
  overdue: {
    en: 'Overdue',
    kn: 'ದಿನ ಮೀರಿದೆ',
    badge: 'bg-rose-100 dark:bg-rose-950/60 text-rose-800 dark:text-rose-300 border border-rose-300 dark:border-rose-800'
  },
  due_today: {
    en: 'Due Today',
    kn: 'ಇಂದೇ ಪರಿಶೀಲಿಸಿ',
    badge: 'bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border border-amber-300 dark:border-amber-800'
  },
  upcoming: {
    en: 'Upcoming',
    kn: 'ಮುಂಬರುವ',
    badge: 'bg-blue-100 dark:bg-blue-950/60 text-blue-800 dark:text-blue-300 border border-blue-300 dark:border-blue-800'
  },
  completed: {
    en: 'Completed',
    kn: 'ಪೂರ್ಣಗೊಂಡಿದೆ',
    badge: 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-800'
  }
};

/**
 * Parses a farmer-entered result string which may contain:
 * - "[improved] Stopped spreading"
 * - "improved"
 * - or free-form text
 */
export const parseResult = (raw?: string): { state: FarmMemoryResultState | null; text: string } => {
  if (!raw || !raw.trim()) return { state: null, text: '' };
  const trimmed = raw.trim();
  const match = trimmed.match(/^\[(improved|no_change|worsened|resolved)\]\s*(.*)$/i);
  if (match) {
    return {
      state: match[1].toLowerCase() as FarmMemoryResultState,
      text: match[2].trim()
    };
  }
  const lower = trimmed.toLowerCase();
  if (['improved', 'no_change', 'worsened', 'resolved'].includes(lower)) {
    return {
      state: lower as FarmMemoryResultState,
      text: ''
    };
  }
  return { state: null, text: trimmed };
};

export const formatResultPayload = (state: FarmMemoryResultState | '', notes: string): string | undefined => {
  if (!state && !notes.trim()) return undefined;
  if (state && notes.trim()) return `[${state}] ${notes.trim()}`;
  if (state) return `[${state}]`;
  return notes.trim();
};

export function sanitizeFarmerErrorMessage(
  rawError: any,
  isKannada: boolean,
  action: 'save' | 'fetch' | 'delete' | 'update' = 'save'
): string {
  const text = typeof rawError === 'string' ? rawError : rawError?.message || '';

  // Check for technical error indicators: stack traces, URLs, Firebase, status codes, server paths
  const isTechnical =
    !text ||
    /FirebaseError|PERMISSION_DENIED|INTERNAL|500|404|403|fetch|NetworkError|TypeError|SyntaxError|at (?:server|node|dist|src)\b|http:\/\/|https:\/\/|apiKey|process\.env/i.test(text);

  if (isTechnical) {
    if (action === 'save' || action === 'update') {
      return isKannada
        ? 'ಈ ಮಾಹಿತಿಯನ್ನು ಉಳಿಸಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ. ದಯವಿಟ್ಟು ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.'
        : 'Unable to save this information. Please try again.';
    }
    if (action === 'delete') {
      return isKannada
        ? 'ನೆನಪನ್ನು ಅಳಿಸಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ. ದಯವಿಟ್ಟು ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.'
        : 'Unable to delete farm memory. Please try again.';
    }
    return isKannada
      ? 'ಮಾಹಿತಿಯನ್ನು ಲೋಡ್ ಮಾಡಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ. ದಯವಿಟ್ಟು ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.'
      : 'Unable to load information. Please try again.';
  }

  // If it's a known clean, short validation error in English, translate or keep clean
  if (text.includes('Please enter a title') || text.includes('title is required')) {
    return isKannada ? 'ದಯವಿಟ್ಟು ಶೀರ್ಷಿಕೆಯನ್ನು ನಮೂದಿಸಿ' : 'Please enter a title';
  }
  if (text.includes('create your Farm Profile first') || text.includes('Farm profile')) {
    return isKannada ? 'ದಯವಿಟ್ಟು ಮೊದಲು ನಿಮ್ಮ ಜಮೀನಿನ ಪ್ರೊಫೈಲ್ ರಚಿಸಿ' : 'Please create your Farm Profile first';
  }
  if (text.includes('sign in') || text.includes('log in')) {
    return isKannada ? 'ದಯವಿಟ್ಟು ಲಾಗಿನ್ ಆಗಿ' : 'Please sign in to continue';
  }

  return text;
}

export const FarmMemoryView: React.FC<FarmMemoryProps> = ({
  user,
  profile,
  farmProfile,
  onNavigateToProfile,
  initialMemoryId,
  initialAction,
  onClearInitialMemory
}) => {
  const isKannada = profile?.language === 'Kannada';

  const [memories, setMemories] = useState<FarmMemory[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [memorySource, setMemorySource] = useState<'server' | 'cache' | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Search & Filter State
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCrop, setSelectedCrop] = useState<string>('all');
  const [selectedEventType, setSelectedEventType] = useState<string>('all');
  const [selectedStatus, setSelectedStatus] = useState<string>('all');
  const [selectedFollowUp, setSelectedFollowUp] = useState<string>('all');
  const [fromDate, setFromDate] = useState<string>('');
  const [toDate, setToDate] = useState<string>('');
  const [showFiltersMobile, setShowFiltersMobile] = useState(false);

  // Detail View State
  const [selectedDetailMemory, setSelectedDetailMemory] = useState<FarmMemory | null>(null);

  // Add / Edit Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingMemoryId, setEditingMemoryId] = useState<string | null>(null);

  // Form inputs
  const [formCrop, setFormCrop] = useState('');
  const [formEventType, setFormEventType] = useState<FarmMemoryEventType>('problem');
  const [formTitle, setFormTitle] = useState('');
  const [formDescription, setFormDescription] = useState('');
  const [formStatus, setFormStatus] = useState<FarmMemoryStatus>('open');
  const [formActionTaken, setFormActionTaken] = useState('');
  const [formTreatmentUsed, setFormTreatmentUsed] = useState('');
  const [formFollowUpDate, setFormFollowUpDate] = useState('');
  const [formResultState, setFormResultState] = useState<FarmMemoryResultState | ''>('');
  const [formResultNotes, setFormResultNotes] = useState('');
  const [formFarmerNotes, setFormFarmerNotes] = useState('');
  const [formPhotoUrl, setFormPhotoUrl] = useState('');
  const [photoError, setPhotoError] = useState<string | null>(null);

  // Delete modal state
  const [deletingMemoryId, setDeletingMemoryId] = useState<string | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  // Full-image preview state
  const [previewPhotoUrl, setPreviewPhotoUrl] = useState<string | null>(null);

  // Modal accessibility refs and hooks
  const addEditModalRef = useRef<HTMLDivElement | null>(null);
  const detailModalRef = useRef<HTMLDivElement | null>(null);
  const deleteModalRef = useRef<HTMLDivElement | null>(null);

  useModalAccessibility({
    isOpen: isModalOpen,
    onClose: () => {
      setIsModalOpen(false);
      onClearInitialMemory?.();
    },
    modalRef: addEditModalRef
  });

  useModalAccessibility({
    isOpen: selectedDetailMemory !== null,
    onClose: () => setSelectedDetailMemory(null),
    modalRef: detailModalRef
  });

  useModalAccessibility({
    isOpen: deletingMemoryId !== null,
    onClose: () => setDeletingMemoryId(null),
    modalRef: deleteModalRef
  });

  const getHeaders = () => {
    const sessionId = localStorage.getItem('krutha_session_id');
    const headers: Record<string, string> = {
      'Accept': 'application/json',
      'Content-Type': 'application/json'
    };
    if (sessionId) headers['x-session-id'] = sessionId;
    return headers;
  };

  const getUserCacheKey = () => {
    return user?.id ? `krutha_farm_memories_${user.id}` : null;
  };

  const updateCachedMemories = (updater: (prev: FarmMemory[]) => FarmMemory[]) => {
    const cacheKey = getUserCacheKey();
    if (!cacheKey) return;
    try {
      const raw = localStorage.getItem(cacheKey);
      const currentList: FarmMemory[] = raw ? JSON.parse(raw) : [];
      const updatedList = updater(currentList);
      localStorage.setItem(cacheKey, JSON.stringify(updatedList));
    } catch (e) {
      // storage quota or error
    }
  };

  const fetchMemories = async () => {
    setIsLoading(true);
    setErrorMsg(null);

    try {
      const res = await fetch(`/api/farm-memory?_t=${Date.now()}`, {
        method: 'GET',
        headers: getHeaders(),
        credentials: 'include'
      });

      if (res.ok) {
        const data = await res.json();
        if (data.success && Array.isArray(data.memories)) {
          setMemories(data.memories);
          setMemorySource('server');
          const cacheKey = getUserCacheKey();
          if (cacheKey) {
            try {
              localStorage.setItem(cacheKey, JSON.stringify(data.memories));
            } catch (e) {
              // storage full
            }
          }
        }
      } else if (res.status === 401) {
        setErrorMsg(isKannada ? 'ದಯವಿಟ್ಟು ಲಾಗಿನ್ ಆಗಿ' : 'Please sign in to access farm memories');
      } else {
        const data = await res.json().catch(() => ({}));
        setErrorMsg(sanitizeFarmerErrorMessage(data.error, isKannada, 'fetch'));
      }
    } catch (err: any) {
      console.error('[FARM MEMORY FETCH ERROR]:', err);
      const cacheKey = getUserCacheKey();
      if (cacheKey) {
        try {
          const cached = localStorage.getItem(cacheKey);
          if (cached) {
            setMemories(JSON.parse(cached));
            setMemorySource('cache');
          }
        } catch (e) {
          // ignore
        }
      }
      setErrorMsg(isKannada ? 'ನೆಟ್‌ವರ್ಕ್ ದೋಷ. ಸ್ಥಳೀಯ ಸಂಗ್ರಹಣೆಯಿಂದ ಲೋಡ್ ಮಾಡಲಾಗಿದೆ.' : 'Network error. Showing locally saved memories.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchMemories();
  }, [user?.id]);

  // Today's Date String YYYY-MM-DD
  const todayStr = useMemo(() => new Date().toISOString().slice(0, 10), []);

  // Helper to determine follow-up classification
  const getFollowUpStatus = (dateStr?: string, memoryStatus?: FarmMemoryStatus): 'overdue' | 'due_today' | 'upcoming' | 'completed' | null => {
    if (!dateStr) return null;
    if (memoryStatus === 'resolved') return 'completed';
    const target = dateStr.slice(0, 10);
    if (target < todayStr) return 'overdue';
    if (target === todayStr) return 'due_today';
    return 'upcoming';
  };

  // Distinct crops list from actual memories + farm profile
  const availableCrops = useMemo(() => {
    const crops = new Set<string>();
    if (farmProfile?.crop?.trim()) crops.add(farmProfile.crop.trim());
    memories.forEach(m => {
      if (m.crop && m.crop.trim()) crops.add(m.crop.trim());
    });
    return Array.from(crops);
  }, [memories, farmProfile?.crop]);

  // Factual Summary Calculations strictly from real stored memories
  const summaryStats = useMemo(() => {
    const total = memories.length;
    let openProblems = 0;
    let inProgress = 0;
    let monitoring = 0;
    let resolved = 0;
    let upcomingFollowUps = 0;
    let overdueFollowUps = 0;
    let dueTodayFollowUps = 0;

    memories.forEach(m => {
      if (m.eventType === 'problem' && m.status === 'open') {
        openProblems++;
      }
      if (m.status === 'in_progress') {
        inProgress++;
      } else if (m.status === 'monitoring') {
        monitoring++;
      } else if (m.status === 'resolved') {
        resolved++;
      }

      if (m.followUpDate && m.status !== 'resolved') {
        const fu = getFollowUpStatus(m.followUpDate, m.status);
        if (fu === 'overdue') overdueFollowUps++;
        else if (fu === 'due_today') dueTodayFollowUps++;
        else if (fu === 'upcoming') upcomingFollowUps++;
      }
    });

    return {
      total,
      openProblems,
      inProgress,
      monitoring,
      resolved,
      upcomingFollowUps,
      overdueFollowUps,
      dueTodayFollowUps
    };
  }, [memories, todayStr]);

  // Filtered Memories with Search and Multiple Active Filters
  const filteredMemories = useMemo(() => {
    return memories.filter(mem => {
      // 1. Crop filter
      if (selectedCrop !== 'all' && mem.crop.toLowerCase() !== selectedCrop.toLowerCase()) {
        return false;
      }

      // 2. Event Type filter
      if (selectedEventType !== 'all' && mem.eventType !== selectedEventType) {
        return false;
      }

      // 3. Status filter
      if (selectedStatus !== 'all' && mem.status !== selectedStatus) {
        return false;
      }

      // 4. Follow-up filter
      if (selectedFollowUp !== 'all') {
        const fu = getFollowUpStatus(mem.followUpDate, mem.status);
        if (fu !== selectedFollowUp) return false;
      }

      // 5. Date range
      const recordDate = (mem.createdAt || '').slice(0, 10);
      if (fromDate && recordDate && recordDate < fromDate) {
        return false;
      }
      if (toDate && recordDate && recordDate > toDate) {
        return false;
      }

      // 6. Search query across: title, description, crop, actionTaken, treatmentUsed, result, farmerNotes
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const matchesTitle = (mem.title || '').toLowerCase().includes(q);
        const matchesDesc = (mem.description || '').toLowerCase().includes(q);
        const matchesCrop = (mem.crop || '').toLowerCase().includes(q);
        const matchesAction = (mem.actionTaken || '').toLowerCase().includes(q);
        const matchesTreatment = (mem.treatmentUsed || '').toLowerCase().includes(q);
        const matchesResult = (mem.result || '').toLowerCase().includes(q);
        const matchesNotes = (mem.farmerNotes || '').toLowerCase().includes(q);

        if (!matchesTitle && !matchesDesc && !matchesCrop && !matchesAction && !matchesTreatment && !matchesResult && !matchesNotes) {
          return false;
        }
      }

      return true;
    });
  }, [memories, selectedCrop, selectedEventType, selectedStatus, selectedFollowUp, fromDate, toDate, searchQuery, todayStr]);

  // Check if any filter is active
  const hasActiveFilters = searchQuery.trim() !== '' ||
    selectedCrop !== 'all' ||
    selectedEventType !== 'all' ||
    selectedStatus !== 'all' ||
    selectedFollowUp !== 'all' ||
    fromDate !== '' ||
    toDate !== '';

  const handleClearFilters = () => {
    setSearchQuery('');
    setSelectedCrop('all');
    setSelectedEventType('all');
    setSelectedStatus('all');
    setSelectedFollowUp('all');
    setFromDate('');
    setToDate('');
  };

  // Safe Related Memory Grouping based on available factual fields: same crop or same problem context
  const getRelatedMemories = (target: FarmMemory): FarmMemory[] => {
    return memories.filter(m => {
      if (m.id === target.id) return false;
      const sameCrop = m.crop && target.crop && m.crop.toLowerCase() === target.crop.toLowerCase();
      const sameProblem = m.eventType === 'problem' && target.eventType === 'problem';
      return sameCrop || sameProblem;
    }).slice(0, 6);
  };

  const openAddModal = () => {
    onClearInitialMemory?.();
    setEditingMemoryId(null);
    setFormCrop(farmProfile?.crop || 'Arecanut');
    setFormEventType('problem');
    setFormTitle('');
    setFormDescription('');
    setFormStatus('open');
    setFormActionTaken('');
    setFormTreatmentUsed('');
    setFormFollowUpDate('');
    setFormResultState('');
    setFormResultNotes('');
    setFormFarmerNotes('');
    setFormPhotoUrl('');
    setPhotoError(null);
    setErrorMsg(null);
    setIsModalOpen(true);
  };

  const openEditModal = (mem: FarmMemory) => {
    setEditingMemoryId(mem.id);
    setFormCrop(mem.crop || farmProfile?.crop || '');
    setFormEventType(mem.eventType);
    setFormTitle(mem.title);
    setFormDescription(mem.description || '');
    setFormStatus(mem.status || 'open');
    setFormActionTaken(mem.actionTaken || '');
    setFormTreatmentUsed(mem.treatmentUsed || '');
    setFormFollowUpDate(mem.followUpDate || '');
    
    const parsed = parseResult(mem.result);
    setFormResultState(parsed.state || '');
    setFormResultNotes(parsed.text || '');
    
    setFormFarmerNotes(mem.farmerNotes || '');
    setFormPhotoUrl(mem.photoUrl || '');
    setPhotoError(null);
    setErrorMsg(null);
    setIsModalOpen(true);
  };

  // Triggered when navigated to a specific memory from Daily Intelligence
  useEffect(() => {
    if (initialMemoryId && memories.length > 0 && !isLoading) {
      const target = memories.find(m => m.id === initialMemoryId);
      if (target) {
        if (initialAction === 'update') {
          openEditModal(target);
        } else {
          setSelectedDetailMemory(target);
        }
      }
    }
  }, [initialMemoryId, initialAction, memories, isLoading]);

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 2 * 1024 * 1024) {
      setPhotoError(isKannada ? 'ಫೋಟೋದ ಗಾತ್ರ 2 MB ಗಿಂತ ಕಡಿಮೆ ಇರಬೇಕು.' : 'Photo size must be under 2 MB.');
      e.target.value = '';
      return;
    }

    setPhotoError(null);
    const reader = new FileReader();
    reader.onload = (loadEvt) => {
      const result = loadEvt.target?.result as string;
      if (result) {
        setFormPhotoUrl(result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSaveMemory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;

    if (!formTitle.trim()) {
      setErrorMsg(isKannada ? 'ದಯವಿಟ್ಟು ಶೀರ್ಷಿಕೆಯನ್ನು ನಮೂದಿಸಿ' : 'Please enter a title');
      return;
    }

    if (!farmProfile) {
      setErrorMsg(isKannada ? 'ದಯವಿಟ್ಟು ಮೊದಲು ನಿಮ್ಮ ಜಮೀನಿನ ಪ್ರೊಫೈಲ್ ರಚಿಸಿ' : 'Please create your Farm Profile first before adding memories');
      return;
    }

    setIsSubmitting(true);
    setErrorMsg(null);

    const formattedResult = formatResultPayload(formResultState, formResultNotes);

    const payload = {
      farmId: farmProfile.id,
      crop: formCrop.trim() || farmProfile.crop,
      eventType: formEventType,
      title: formTitle.trim(),
      description: formDescription.trim(),
      status: formStatus,
      actionTaken: formActionTaken.trim() || undefined,
      treatmentUsed: formTreatmentUsed.trim() || undefined,
      followUpDate: formFollowUpDate.trim() || undefined,
      result: formattedResult,
      farmerNotes: formFarmerNotes.trim() || undefined,
      photoUrl: formPhotoUrl.trim() || undefined
    };

    try {
      const url = editingMemoryId 
        ? `/api/farm-memory/${editingMemoryId}` 
        : '/api/farm-memory';
      
      const method = editingMemoryId ? 'PUT' : 'POST';

      const res = await fetch(url, {
        method,
        headers: getHeaders(),
        credentials: 'include',
        body: JSON.stringify(payload)
      });

      const data = await res.json();

      if (res.ok && data.success && data.memory) {
        setMemorySource('server');
        if (editingMemoryId) {
          setMemories(prev => prev.map(m => m.id === editingMemoryId ? data.memory : m));
          updateCachedMemories(prev => prev.map(m => m.id === editingMemoryId ? data.memory : m));
          if (selectedDetailMemory?.id === editingMemoryId) {
            setSelectedDetailMemory(data.memory);
          }
          setSuccessMsg(isKannada ? 'ನೆನಪು ನವೀಕರಿಸಲಾಗಿದೆ!' : 'Farm memory updated successfully!');
        } else {
          setMemories(prev => [data.memory, ...prev]);
          updateCachedMemories(prev => [data.memory, ...prev]);
          setSuccessMsg(isKannada ? 'ಹೊಸ ನೆನಪು ಸೇರಿಸಲಾಗಿದೆ!' : 'New farm memory added successfully!');
        }

        setIsModalOpen(false);
        onClearInitialMemory?.();
        setTimeout(() => setSuccessMsg(null), 3500);
      } else {
        throw new Error(data.error || 'Failed to save farm memory');
      }
    } catch (err: any) {
      console.error('[FARM MEMORY SAVE ERROR]:', err);
      const safeMsg = sanitizeFarmerErrorMessage(err?.message, isKannada, editingMemoryId ? 'update' : 'save');
      setErrorMsg(safeMsg);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleQuickStatusChange = async (memoryId: string, nextStatus: FarmMemoryStatus) => {
    try {
      const res = await fetch(`/api/farm-memory/${memoryId}`, {
        method: 'PUT',
        headers: getHeaders(),
        credentials: 'include',
        body: JSON.stringify({ status: nextStatus })
      });
      const data = await res.json();
      if (res.ok && data.success && data.memory) {
        setMemories(prev => prev.map(m => m.id === memoryId ? data.memory : m));
        updateCachedMemories(prev => prev.map(m => m.id === memoryId ? data.memory : m));
        if (selectedDetailMemory?.id === memoryId) {
          setSelectedDetailMemory(data.memory);
        }
      }
    } catch (err) {
      console.error('[QUICK STATUS UPDATE ERROR]:', err);
    }
  };

  const handleDeleteMemory = async () => {
    if (!deletingMemoryId || isDeleting) return;

    setIsDeleting(true);
    try {
      const res = await fetch(`/api/farm-memory/${deletingMemoryId}`, {
        method: 'DELETE',
        headers: getHeaders(),
        credentials: 'include'
      });

      const data = await res.json();
      if (res.ok && data.success) {
        setMemories(prev => prev.filter(m => m.id !== deletingMemoryId));
        updateCachedMemories(prev => prev.filter(m => m.id !== deletingMemoryId));
        if (selectedDetailMemory?.id === deletingMemoryId) {
          setSelectedDetailMemory(null);
        }
        setDeletingMemoryId(null);
        setSuccessMsg(isKannada ? 'ನೆನಪು ಅಳಿಸಲಾಗಿದೆ' : 'Farm memory deleted');
        setTimeout(() => setSuccessMsg(null), 3000);
      } else {
        throw new Error(data.error || 'Failed to delete');
      }
    } catch (err: any) {
      console.error('[FARM MEMORY DELETE ERROR]:', err);
      const safeMsg = sanitizeFarmerErrorMessage(err?.message, isKannada, 'delete');
      setErrorMsg(safeMsg);
    } finally {
      setIsDeleting(false);
    }
  };

  const formatDate = (isoString?: string) => {
    if (!isoString) return '';
    try {
      const d = new Date(isoString);
      return d.toLocaleDateString(isKannada ? 'kn-IN' : 'en-IN', {
        day: 'numeric',
        month: 'short',
        year: 'numeric'
      });
    } catch (e) {
      return isoString;
    }
  };

  // Guard: If no farm profile registered yet
  if (!farmProfile) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center p-6 text-center">
        <div className="w-16 h-16 rounded-2xl bg-amber-100 dark:bg-amber-950/50 text-amber-700 dark:text-amber-400 flex items-center justify-center mb-4 border border-amber-200 dark:border-amber-900 shadow-xs">
          <DocumentTextIcon className="w-8 h-8" />
        </div>
        <h3 className="text-lg font-black text-stone-900 dark:text-white mb-2">
          {isKannada ? 'ಜಮೀನಿನ ಪ್ರೊಫೈಲ್ ಅಗತ್ಯವಿದೆ' : 'Farm Profile Required'}
        </h3>
        <p className="text-xs text-stone-600 dark:text-stone-400 max-w-sm mb-6 leading-relaxed">
          {isKannada 
            ? 'ಜಮೀನಿನ ನೆನಪುಗಳು, ರೋಗಗಳು, ಔಷಧಿ ಹಾಗೂ ಕ್ರಮಗಳ ಇತಿಹಾಸವನ್ನು ದಾಖಲಿಸಲು ಮೊದಲು ನಿಮ್ಮ ಜಮೀನಿನ ವಿವರವನ್ನು ಭರ್ತಿ ಮಾಡಿ.'
            : 'To record farm problems, treatments, observations, and follow-ups in Farm Memory, please complete your Farm Profile first.'}
        </p>
        <button
          onClick={onNavigateToProfile}
          className="min-h-[44px] px-5 py-2.5 rounded-xl bg-green-700 hover:bg-green-800 text-white text-xs font-black shadow-md transition-all flex items-center gap-2 cursor-pointer"
          id="btn-go-to-farm-profile"
        >
          <PencilSquareIcon className="w-4 h-4" />
          {isKannada ? 'ಜಮೀನಿನ ಪ್ರೊಫೈಲ್ ಭರ್ತಿ ಮಾಡಿ' : 'Complete Farm Profile'}
        </button>
      </div>
    );
  }

  return (
    <div className="flex-1 flex flex-col overflow-y-auto px-4 py-4 sm:px-6 max-w-4xl mx-auto w-full pb-28">
      {/* Top Header & Add Memory Button */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
        <div>
          <h2 className="text-base sm:text-lg font-black text-stone-900 dark:text-white flex items-center gap-2 flex-wrap">
            <span>{isKannada ? 'ಜಮೀನಿನ ನೆನಪುಗಳ ಇತಿಹಾಸ' : 'Farm Memory Intelligence'}</span>
            <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-stone-200 dark:bg-stone-800 text-stone-700 dark:text-stone-300">
              {memories.length} {isKannada ? 'ದಾಖಲೆಗಳು' : 'records'}
            </span>
            {memorySource === 'cache' && (
              <span id="badge-farm-memory-cached" className="flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-full bg-amber-100 dark:bg-amber-950/70 text-amber-800 dark:text-amber-300 border border-amber-300 dark:border-amber-800">
                <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse" />
                <span>{isKannada ? 'ಸ್ಥಳೀಯ ಸಂಗ್ರಹ' : 'Offline Cache'}</span>
              </span>
            )}
          </h2>
          <p className="text-xs text-stone-500 dark:text-stone-400 mt-0.5">
            {farmProfile.crop} • {farmProfile.village}, {farmProfile.taluk}
          </p>
        </div>

        <button
          onClick={openAddModal}
          id="btn-add-farm-memory"
          className="min-h-[44px] px-4 py-2.5 rounded-xl bg-green-700 hover:bg-green-800 text-white text-xs font-black shadow-md hover:shadow-lg transition-all flex items-center justify-center gap-2 cursor-pointer self-start sm:self-auto shrink-0"
        >
          <PlusIcon className="w-4 h-4" />
          <span>{isKannada ? '+ ಹೊಸ ನೆನಪು ದಾಖಲಿಸಿ' : '+ Add Memory'}</span>
        </button>
      </div>

      {/* Notifications / Alerts */}
      <AnimatePresence>
        {errorMsg && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            id="farm-memory-error-banner"
            role="alert"
            aria-live="assertive"
            className="mb-4 p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-900 text-rose-800 dark:text-rose-300 text-xs flex items-center gap-2"
          >
            <ExclamationTriangleIcon className="w-4 h-4 shrink-0 text-rose-600" />
            <span className="flex-1 font-medium">{errorMsg}</span>
            <button 
              type="button"
              onClick={() => setErrorMsg(null)} 
              aria-label={isKannada ? 'ದೋಷ ಸಂದೇಶ ಮುಚ್ಚಿ' : 'Dismiss error'}
              className="text-rose-500 hover:text-rose-700 p-1 min-h-[44px] min-w-[44px] flex items-center justify-center cursor-pointer"
            >
              <XMarkIcon className="w-4 h-4" />
            </button>
          </motion.div>
        )}

        {successMsg && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className="mb-4 p-3.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-900 text-emerald-800 dark:text-emerald-300 text-xs flex items-center gap-2"
          >
            <CheckCircleIcon className="w-4 h-4 shrink-0 text-emerald-600" />
            <span className="flex-1 font-semibold">{successMsg}</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* =============================================================== */}
      {/* 3. FACTUAL FARM MEMORY SUMMARY CARDS */}
      {/* =============================================================== */}
      <div className="mb-5">
        <div className="flex items-center justify-between mb-2">
          <span className="text-[11px] font-black uppercase tracking-wider text-stone-500 dark:text-stone-400">
            {isKannada ? 'ಜಮೀನಿನ ವಾಸ್ತವಿಕ ಸಾರಾಂಶ (Factual Summary)' : 'Farm Memory Summary'}
          </span>
          <span className="text-[10px] text-stone-400 dark:text-stone-500">
            {isKannada ? 'ದಾಖಲೆಗಳಿಂದ ನೇರವಾಗಿ ಲೆಕ್ಕಹಾಕಲಾಗಿದೆ' : 'Calculated from verified records'}
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2">
          {/* Total */}
          <button
            type="button"
            onClick={handleClearFilters}
            className="p-2.5 rounded-xl bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 text-left hover:border-stone-400 dark:hover:border-stone-600 transition-all cursor-pointer flex flex-col justify-between min-h-[64px]"
            id="summary-card-total"
          >
            <span className="text-[10px] font-bold text-stone-500 dark:text-stone-400">
              {isKannada ? 'ಒಟ್ಟು ನೆನಪುಗಳು' : 'Total Memories'}
            </span>
            <span className="text-base font-black text-stone-900 dark:text-white">
              {summaryStats.total}
            </span>
          </button>

          {/* Open Problems */}
          <button
            type="button"
            onClick={() => { setSelectedEventType('problem'); setSelectedStatus('open'); }}
            className="p-2.5 rounded-xl bg-rose-50/50 dark:bg-rose-950/20 border border-rose-200/70 dark:border-rose-900/40 text-left hover:border-rose-400 transition-all cursor-pointer flex flex-col justify-between min-h-[64px]"
            id="summary-card-open-problems"
          >
            <span className="text-[10px] font-bold text-rose-700 dark:text-rose-400">
              {isKannada ? 'ಮುಕ್ತ ಸಮಸ್ಯೆಗಳು' : 'Open Problems'}
            </span>
            <span className="text-base font-black text-rose-700 dark:text-rose-300">
              {summaryStats.openProblems}
            </span>
          </button>

          {/* In Progress */}
          <button
            type="button"
            onClick={() => setSelectedStatus('in_progress')}
            className="p-2.5 rounded-xl bg-blue-50/50 dark:bg-blue-950/20 border border-blue-200/70 dark:border-blue-900/40 text-left hover:border-blue-400 transition-all cursor-pointer flex flex-col justify-between min-h-[64px]"
            id="summary-card-in-progress"
          >
            <span className="text-[10px] font-bold text-blue-700 dark:text-blue-400">
              {isKannada ? 'ಪ್ರಗತಿಯಲ್ಲಿದೆ' : 'In Progress'}
            </span>
            <span className="text-base font-black text-blue-700 dark:text-blue-300">
              {summaryStats.inProgress}
            </span>
          </button>

          {/* Monitoring */}
          <button
            type="button"
            onClick={() => setSelectedStatus('monitoring')}
            className="p-2.5 rounded-xl bg-purple-50/50 dark:bg-purple-950/20 border border-purple-200/70 dark:border-purple-900/40 text-left hover:border-purple-400 transition-all cursor-pointer flex flex-col justify-between min-h-[64px]"
            id="summary-card-monitoring"
          >
            <span className="text-[10px] font-bold text-purple-700 dark:text-purple-400">
              {isKannada ? 'ನಿಗಾದಲ್ಲಿದೆ' : 'Monitoring'}
            </span>
            <span className="text-base font-black text-purple-700 dark:text-purple-300">
              {summaryStats.monitoring}
            </span>
          </button>

          {/* Resolved */}
          <button
            type="button"
            onClick={() => setSelectedStatus('resolved')}
            className="p-2.5 rounded-xl bg-emerald-50/50 dark:bg-emerald-950/20 border border-emerald-200/70 dark:border-emerald-900/40 text-left hover:border-emerald-400 transition-all cursor-pointer flex flex-col justify-between min-h-[64px]"
            id="summary-card-resolved"
          >
            <span className="text-[10px] font-bold text-emerald-700 dark:text-emerald-400">
              {isKannada ? 'ಬಗೆಹರಿದಿದೆ' : 'Resolved'}
            </span>
            <span className="text-base font-black text-emerald-700 dark:text-emerald-300">
              {summaryStats.resolved}
            </span>
          </button>

          {/* Upcoming Follow-ups */}
          <button
            type="button"
            onClick={() => setSelectedFollowUp('upcoming')}
            className="p-2.5 rounded-xl bg-sky-50/50 dark:bg-sky-950/20 border border-sky-200/70 dark:border-sky-900/40 text-left hover:border-sky-400 transition-all cursor-pointer flex flex-col justify-between min-h-[64px]"
            id="summary-card-upcoming"
          >
            <span className="text-[10px] font-bold text-sky-700 dark:text-sky-400">
              {isKannada ? 'ಮುಂಬರುವ ಫಾಲೋ-ಅಪ್' : 'Upcoming'}
            </span>
            <span className="text-base font-black text-sky-700 dark:text-sky-300">
              {summaryStats.upcomingFollowUps}
            </span>
          </button>

          {/* Overdue Follow-ups */}
          <button
            type="button"
            onClick={() => setSelectedFollowUp('overdue')}
            className="p-2.5 rounded-xl bg-amber-50/60 dark:bg-amber-950/20 border border-amber-300/80 dark:border-amber-900/50 text-left hover:border-amber-500 transition-all cursor-pointer flex flex-col justify-between min-h-[64px]"
            id="summary-card-overdue"
          >
            <span className="text-[10px] font-bold text-amber-800 dark:text-amber-400">
              {isKannada ? 'ದಿನ ಮೀರಿದ ಫಾಲೋ-ಅಪ್' : 'Overdue'}
            </span>
            <span className="text-base font-black text-amber-800 dark:text-amber-300">
              {summaryStats.overdueFollowUps}
            </span>
          </button>
        </div>
      </div>

      {/* =============================================================== */}
      {/* 2. SEARCH BAR & 1. FILTER CONTROLS */}
      {/* =============================================================== */}
      <div className="bg-white dark:bg-stone-900 rounded-2xl p-3.5 sm:p-4 border border-stone-200 dark:border-stone-800 shadow-xs mb-4 space-y-3">
        {/* Search Field */}
        <div className="relative">
          <MagnifyingGlassIcon className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-stone-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={isKannada 
              ? 'ರೋಗ, ಬೆಳೆ, ಕ್ರಮ, ಔಷಧಿ ಅಥವಾ ಟಿಪ್ಪಣಿಗಳನ್ನು ಹುಡುಕಿ...' 
              : 'Search problems, crops, treatments, actions, results, notes...'}
            className="w-full pl-9 pr-9 py-2.5 rounded-xl text-xs bg-stone-50 dark:bg-stone-850 border border-stone-200 dark:border-stone-700 text-stone-900 dark:text-white placeholder:text-stone-400 focus:outline-hidden focus:border-green-600 min-h-[44px]"
            id="input-search-farm-memory"
          />
          {searchQuery && (
            <button
              onClick={() => setSearchQuery('')}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-stone-400 hover:text-stone-700 dark:hover:text-stone-200 min-h-[36px] min-w-[36px] flex items-center justify-center cursor-pointer"
              title={isKannada ? 'ಹುಡುಕಾಟ ತೆರವುಗೊಳಿಸಿ' : 'Clear search'}
            >
              <XMarkIcon className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Mobile Filter Toggle & Quick Info */}
        <div className="flex items-center justify-between sm:hidden pt-1">
          <button
            type="button"
            onClick={() => setShowFiltersMobile(prev => !prev)}
            className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-stone-100 dark:bg-stone-800 text-stone-700 dark:text-stone-300 text-xs font-bold min-h-[44px]"
            id="btn-toggle-filters-mobile"
          >
            <FunnelIcon className="w-4 h-4" />
            <span>{isKannada ? 'ಫಿಲ್ಟರ್‌ಗಳು' : 'Filters'}</span>
            {hasActiveFilters && (
              <span className="w-2 h-2 rounded-full bg-green-600"></span>
            )}
          </button>

          {hasActiveFilters && (
            <button
              type="button"
              onClick={handleClearFilters}
              className="text-xs font-bold text-rose-600 dark:text-rose-400 hover:underline min-h-[44px] flex items-center"
              id="btn-clear-filters-mobile"
            >
              {isKannada ? 'ಫಿಲ್ಟರ್ ತೆರವುಗೊಳಿಸಿ' : 'Clear Filters'}
            </button>
          )}
        </div>

        {/* Filters Row (Desktop always visible, Mobile toggleable) */}
        <div className={`${showFiltersMobile ? 'flex' : 'hidden sm:flex'} flex-wrap items-center gap-2 pt-2 border-t border-stone-100 dark:border-stone-800`}>
          {/* Crop Filter */}
          <div className="flex-1 min-w-[140px]">
            <label className="block text-[10px] font-bold text-stone-500 dark:text-stone-400 mb-1">
              {isKannada ? 'ಬೆಳೆ (Crop)' : 'Crop'}
            </label>
            <select
              value={selectedCrop}
              onChange={(e) => setSelectedCrop(e.target.value)}
              className="w-full text-xs px-2.5 py-2 rounded-xl bg-stone-50 dark:bg-stone-850 border border-stone-200 dark:border-stone-700 text-stone-700 dark:text-stone-300 focus:outline-hidden min-h-[44px]"
              id="select-filter-crop"
            >
              <option value="all">{isKannada ? 'ಎಲ್ಲಾ ಬೆಳೆಗಳು (All Crops)' : 'All Crops'}</option>
              {availableCrops.map(c => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </div>

          {/* Event Type Filter */}
          <div className="flex-1 min-w-[140px]">
            <label className="block text-[10px] font-bold text-stone-500 dark:text-stone-400 mb-1">
              {isKannada ? 'ಘಟನೆಯ ಪ್ರಕಾರ (Event)' : 'Event Type'}
            </label>
            <select
              value={selectedEventType}
              onChange={(e) => setSelectedEventType(e.target.value)}
              className="w-full text-xs px-2.5 py-2 rounded-xl bg-stone-50 dark:bg-stone-850 border border-stone-200 dark:border-stone-700 text-stone-700 dark:text-stone-300 focus:outline-hidden min-h-[44px]"
              id="select-filter-event-type"
            >
              <option value="all">{isKannada ? 'ಎಲ್ಲಾ ಘಟನೆಗಳು (All Events)' : 'All Events'}</option>
              <option value="problem">{isKannada ? 'ಸಮಸ್ಯೆ (Problem)' : 'Problem'}</option>
              <option value="observation">{isKannada ? 'ವೀಕ್ಷಣೆ (Observation)' : 'Observation'}</option>
              <option value="treatment">{isKannada ? 'ಉಪಚಾರ / ಔಷಧಿ (Treatment)' : 'Treatment'}</option>
              <option value="action">{isKannada ? 'ಕೈಗೊಂಡ ಕ್ರಮ (Action)' : 'Action Taken'}</option>
              <option value="follow-up">{isKannada ? 'ಫಾಲೋ-ಅಪ್ (Follow-up)' : 'Follow-up'}</option>
              <option value="result">{isKannada ? 'ಫಲಿತಾಂಶ (Result)' : 'Result'}</option>
            </select>
          </div>

          {/* Status Filter */}
          <div className="flex-1 min-w-[140px]">
            <label className="block text-[10px] font-bold text-stone-500 dark:text-stone-400 mb-1">
              {isKannada ? 'ಸ್ಥಿತಿ (Status)' : 'Status'}
            </label>
            <select
              value={selectedStatus}
              onChange={(e) => setSelectedStatus(e.target.value)}
              className="w-full text-xs px-2.5 py-2 rounded-xl bg-stone-50 dark:bg-stone-850 border border-stone-200 dark:border-stone-700 text-stone-700 dark:text-stone-300 focus:outline-hidden min-h-[44px]"
              id="select-filter-status"
            >
              <option value="all">{isKannada ? 'ಎಲ್ಲಾ ಸ್ಥಿತಿ (All Statuses)' : 'All Statuses'}</option>
              <option value="open">{isKannada ? 'ಮುಕ್ತ (Open)' : 'Open'}</option>
              <option value="in_progress">{isKannada ? 'ಪ್ರಗತಿಯಲ್ಲಿದೆ (In Progress)' : 'In Progress'}</option>
              <option value="monitoring">{isKannada ? 'ನಿಗಾದಲ್ಲಿದೆ (Monitoring)' : 'Monitoring'}</option>
              <option value="resolved">{isKannada ? 'ಬಗೆಹರಿದಿದೆ (Resolved)' : 'Resolved'}</option>
            </select>
          </div>

          {/* Follow-up Tracking Filter */}
          <div className="flex-1 min-w-[140px]">
            <label className="block text-[10px] font-bold text-stone-500 dark:text-stone-400 mb-1">
              {isKannada ? 'ಫಾಲೋ-ಅಪ್ ಟ್ರ್ಯಾಕಿಂಗ್' : 'Follow-up'}
            </label>
            <select
              value={selectedFollowUp}
              onChange={(e) => setSelectedFollowUp(e.target.value)}
              className="w-full text-xs px-2.5 py-2 rounded-xl bg-stone-50 dark:bg-stone-850 border border-stone-200 dark:border-stone-700 text-stone-700 dark:text-stone-300 focus:outline-hidden min-h-[44px]"
              id="select-filter-followup"
            >
              <option value="all">{isKannada ? 'ಎಲ್ಲಾ ಫಾಲೋ-ಅಪ್‌ಗಳು' : 'All Follow-ups'}</option>
              <option value="overdue">{isKannada ? 'ದಿನ ಮೀರಿದೆ (Overdue)' : 'Overdue'}</option>
              <option value="due_today">{isKannada ? 'ಇಂದೇ ಪರಿಶೀಲಿಸಿ (Due Today)' : 'Due Today'}</option>
              <option value="upcoming">{isKannada ? 'ಮುಂಬರುವ (Upcoming)' : 'Upcoming'}</option>
              <option value="completed">{isKannada ? 'ಪೂರ್ಣಗೊಂಡಿದೆ (Completed)' : 'Completed'}</option>
            </select>
          </div>

          {/* Date Range: From */}
          <div className="w-36">
            <label className="block text-[10px] font-bold text-stone-500 dark:text-stone-400 mb-1">
              {isKannada ? 'ಇಂದ (From Date)' : 'From Date'}
            </label>
            <input
              type="date"
              value={fromDate}
              onChange={(e) => setFromDate(e.target.value)}
              className="w-full text-xs px-2 py-2 rounded-xl bg-stone-50 dark:bg-stone-850 border border-stone-200 dark:border-stone-700 text-stone-700 dark:text-stone-300 focus:outline-hidden min-h-[44px]"
              id="input-filter-from-date"
            />
          </div>

          {/* Date Range: To */}
          <div className="w-36">
            <label className="block text-[10px] font-bold text-stone-500 dark:text-stone-400 mb-1">
              {isKannada ? 'ವರೆಗೆ (To Date)' : 'To Date'}
            </label>
            <input
              type="date"
              value={toDate}
              onChange={(e) => setToDate(e.target.value)}
              className="w-full text-xs px-2 py-2 rounded-xl bg-stone-50 dark:bg-stone-850 border border-stone-200 dark:border-stone-700 text-stone-700 dark:text-stone-300 focus:outline-hidden min-h-[44px]"
              id="input-filter-to-date"
            />
          </div>

          {/* Clear Filters Button (Desktop) */}
          {hasActiveFilters && (
            <div className="hidden sm:flex items-end pb-0.5">
              <button
                type="button"
                onClick={handleClearFilters}
                className="px-3 py-2 rounded-xl text-xs font-bold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 transition-all cursor-pointer min-h-[44px] flex items-center gap-1"
                id="btn-clear-filters-desktop"
              >
                <XMarkIcon className="w-4 h-4" />
                <span>{isKannada ? 'ಫಿಲ್ಟರ್ ತೆರವುಗೊಳಿಸಿ' : 'Clear Filters'}</span>
              </button>
            </div>
          )}
        </div>
      </div>

      {/* =============================================================== */}
      {/* TIMELINE LIST / EMPTY STATE */}
      {/* =============================================================== */}
      {isLoading ? (
        <div className="flex flex-col items-center justify-center py-16 text-stone-400 gap-2">
          <ArrowPathIcon className="w-6 h-6 animate-spin text-green-600" />
          <span className="text-xs font-medium">
            {isKannada ? 'ನೆನಪುಗಳನ್ನು ಲೋಡ್ ಮಾಡಲಾಗುತ್ತಿದೆ...' : 'Loading farm memories...'}
          </span>
        </div>
      ) : filteredMemories.length === 0 ? (
        <div className="p-8 rounded-2xl bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 text-center flex flex-col items-center justify-center">
          <DocumentTextIcon className="w-10 h-10 text-stone-300 dark:text-stone-600 mb-3" />
          <h3 className="text-sm font-black text-stone-800 dark:text-stone-200 mb-1">
            {hasActiveFilters
              ? (isKannada ? 'ಆಯ್ಕೆಮಾಡಿದ ಫಿಲ್ಟರ್‌ಗಳಿಗೆ ಯಾವುದೇ ನೆನಪುಗಳು ಹೊಂದಿಕೆಯಾಗುತ್ತಿಲ್ಲ' : 'No memories match your filters or search')
              : (isKannada ? 'ಇನ್ನೂ ಯಾವುದೇ ನೆನಪುಗಳು ದಾಖಲಾಗಿಲ್ಲ' : 'No farm memories recorded yet')}
          </h3>
          <p className="text-xs text-stone-500 dark:text-stone-400 max-w-sm mb-4">
            {hasActiveFilters
              ? (isKannada ? 'ದಯವಿಟ್ಟು ಫಿಲ್ಟರ್‌ಗಳನ್ನು ಬದಲಾಯಿಸಿ ಅಥವಾ ತೆರವುಗೊಳಿಸಿ.' : 'Try adjusting or clearing your active filters to see your records.')
              : (isKannada 
                  ? 'ನಿಮ್ಮ ಜಮೀನಿನಲ್ಲಿ ಕಂಡ ರೋಗ, ಸಿಂಪಡಿಸಿದ ಔಷಧಿ, ಅಥವಾ ವೀಕ್ಷಣೆಗಳನ್ನು ಇಲ್ಲಿ ದಾಖಲಿಸಿ ಇತಿಹಾಸವನ್ನು ಕಾಪಾಡಿಕೊಳ್ಳಿ.'
                  : 'Log observations, problems, treatments, and results to keep a permanent history of your land.')}
          </p>
          {hasActiveFilters ? (
            <button
              onClick={handleClearFilters}
              className="min-h-[44px] px-4 py-2 rounded-xl bg-stone-200 dark:bg-stone-800 hover:bg-stone-300 text-stone-800 dark:text-stone-200 text-xs font-bold cursor-pointer"
              id="btn-empty-state-clear-filters"
            >
              {isKannada ? 'ಫಿಲ್ಟರ್‌ಗಳನ್ನು ತೆರವುಗೊಳಿಸಿ' : 'Clear All Filters'}
            </button>
          ) : (
            <button
              onClick={openAddModal}
              className="min-h-[44px] px-4 py-2 rounded-xl bg-green-700 hover:bg-green-800 text-white text-xs font-bold shadow-xs cursor-pointer flex items-center gap-1.5"
              id="btn-record-first-memory"
            >
              <PlusIcon className="w-4 h-4" />
              {isKannada ? 'ಮೊದಲ ನೆನಪು ದಾಖಲಿಸಿ' : 'Record First Memory'}
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          {filteredMemories.map((mem) => {
            const eventCfg = EVENT_CONFIG[mem.eventType] || EVENT_CONFIG.problem;
            const statusCfg = STATUS_CONFIG[mem.status] || STATUS_CONFIG.open;
            const EventIcon = eventCfg.icon;
            const followUpStatus = getFollowUpStatus(mem.followUpDate, mem.status);
            const fuCfg = followUpStatus ? FOLLOW_UP_CONFIG[followUpStatus] : null;
            const parsedRes = parseResult(mem.result);
            const resultCfg = parsedRes.state ? RESULT_CONFIG[parsedRes.state] : null;

            return (
              <motion.div
                key={mem.id}
                id={`farm-memory-card-${mem.id}`}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                className="bg-white dark:bg-stone-900 rounded-2xl p-4 sm:p-5 border border-stone-200 dark:border-stone-800 shadow-xs hover:border-stone-300 dark:hover:border-stone-700 transition-all flex flex-col gap-3"
              >
                {/* Header: Event Type + Crop + Date + Follow-Up Status + Card Actions */}
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    {/* Event Type Badge */}
                    <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-black uppercase tracking-wider border ${eventCfg.bg} ${eventCfg.text} ${eventCfg.border}`}>
                      <EventIcon className="w-3.5 h-3.5" />
                      {isKannada ? eventCfg.kn : eventCfg.en}
                    </span>

                    {/* Crop Tag */}
                    <span className="inline-flex items-center gap-1 text-xs font-bold text-stone-600 dark:text-stone-300 bg-stone-100 dark:bg-stone-800 px-2.5 py-1 rounded-md">
                      <TagIcon className="w-3 h-3 text-stone-400" />
                      {mem.crop}
                    </span>

                    {/* Date */}
                    <span className="inline-flex items-center gap-1 text-[11px] text-stone-400 font-mono">
                      <CalendarDaysIcon className="w-3 h-3" />
                      {formatDate(mem.createdAt)}
                    </span>

                    {/* Follow-up status pill */}
                    {fuCfg && (
                      <span className={`text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full ${fuCfg.badge}`}>
                        {isKannada ? fuCfg.kn : fuCfg.en}
                      </span>
                    )}
                  </div>

                  {/* Actions & Status */}
                  <div className="flex items-center gap-1.5">
                    {/* Status Pill */}
                    <span className={`text-[10px] font-black uppercase tracking-wider px-2.5 py-1 rounded-full ${statusCfg.badge}`}>
                      {isKannada ? statusCfg.kn : statusCfg.en}
                    </span>

                    {/* View Details Button */}
                    <button
                      onClick={() => setSelectedDetailMemory(mem)}
                      className="min-h-[44px] min-w-[44px] p-2 rounded-xl text-stone-500 hover:text-green-700 dark:hover:text-green-400 hover:bg-green-50 dark:hover:bg-green-950/30 transition-all cursor-pointer flex items-center justify-center"
                      title={isKannada ? 'ಪೂರ್ಣ ವಿವರ ವೀಕ್ಷಿಸಿ' : 'View Full Details'}
                      id={`btn-view-detail-${mem.id}`}
                    >
                      <ArrowTopRightOnSquareIcon className="w-4 h-4" />
                    </button>

                    {/* Edit button */}
                    <button
                      onClick={() => openEditModal(mem)}
                      className="min-h-[44px] min-w-[44px] p-2 rounded-xl text-stone-400 hover:text-stone-700 dark:hover:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-800 transition-all cursor-pointer flex items-center justify-center"
                      title={isKannada ? 'ತಿದ್ದುಪಡಿ' : 'Edit Memory'}
                      id={`btn-edit-memory-${mem.id}`}
                    >
                      <PencilSquareIcon className="w-4 h-4" />
                    </button>

                    {/* Delete button */}
                    <button
                      onClick={() => setDeletingMemoryId(mem.id)}
                      className="min-h-[44px] min-w-[44px] p-2 rounded-xl text-stone-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 transition-all cursor-pointer flex items-center justify-center"
                      title={isKannada ? 'ಅಳಿಸಿ' : 'Delete Memory'}
                      id={`btn-delete-memory-${mem.id}`}
                    >
                      <TrashIcon className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* Title & Description */}
                <div 
                  className="cursor-pointer group"
                  onClick={() => setSelectedDetailMemory(mem)}
                >
                  <h3 className="text-sm sm:text-base font-black text-stone-900 dark:text-white leading-snug group-hover:text-green-700 dark:group-hover:text-green-400 transition-colors">
                    {mem.title}
                  </h3>
                  {mem.description && (
                    <p className="text-xs text-stone-600 dark:text-stone-300 mt-1 leading-relaxed line-clamp-2">
                      {mem.description}
                    </p>
                  )}
                </div>

                {/* Optional Photo Thumbnail */}
                {mem.photoUrl && (
                  <div className="mt-1">
                    <button
                      type="button"
                      onClick={() => setPreviewPhotoUrl(mem.photoUrl || null)}
                      className="relative rounded-xl overflow-hidden border border-stone-200 dark:border-stone-800 group max-w-xs block cursor-pointer"
                    >
                      <img
                        src={mem.photoUrl}
                        alt={mem.title}
                        referrerPolicy="no-referrer"
                        className="w-full h-32 object-cover group-hover:scale-105 transition-transform"
                      />
                      <div className="absolute inset-0 bg-black/20 group-hover:bg-black/10 flex items-end p-2 transition-all">
                        <span className="text-[10px] font-bold text-white bg-black/60 px-2 py-0.5 rounded-md backdrop-blur-xs flex items-center gap-1">
                          <PhotoIcon className="w-3 h-3" />
                          {isKannada ? 'ಫೋಟೋ ವೀಕ್ಷಿಸಿ' : 'View Photo'}
                        </span>
                      </div>
                    </button>
                  </div>
                )}

                {/* Action Taken & Treatment Details */}
                {(mem.actionTaken || mem.treatmentUsed || mem.followUpDate) && (
                  <div className="p-3 rounded-xl bg-stone-50 dark:bg-stone-850/60 border border-stone-200/60 dark:border-stone-800 text-xs space-y-1.5">
                    {mem.actionTaken && (
                      <div className="flex items-start gap-2">
                        <span className="font-black text-stone-500 text-[11px] uppercase tracking-wider shrink-0 w-24">
                          {isKannada ? 'ಕೈಗೊಂಡ ಕ್ರಮ:' : 'Action:'}
                        </span>
                        <span className="text-stone-800 dark:text-stone-200 font-medium">
                          {mem.actionTaken}
                        </span>
                      </div>
                    )}

                    {mem.treatmentUsed && (
                      <div className="flex items-start gap-2">
                        <span className="font-black text-stone-500 text-[11px] uppercase tracking-wider shrink-0 w-24">
                          {isKannada ? 'ಔಷಧಿ / ಗೊಬ್ಬರ:' : 'Treatment:'}
                        </span>
                        <span className="text-stone-800 dark:text-stone-200 font-medium">
                          {mem.treatmentUsed}
                        </span>
                      </div>
                    )}

                    {mem.followUpDate && (
                      <div className="flex items-start gap-2">
                        <span className="font-black text-stone-500 text-[11px] uppercase tracking-wider shrink-0 w-24">
                          {isKannada ? 'ಫಾಲೋ-ಅಪ್ ದಿನಾಂಕ:' : 'Follow-up:'}
                        </span>
                        <span className="font-bold flex items-center gap-1.5">
                          <span className="text-purple-700 dark:text-purple-300 font-mono">
                            {formatDate(mem.followUpDate)}
                          </span>
                          {fuCfg && (
                            <span className={`text-[9px] font-black uppercase px-2 py-0.2 rounded-full ${fuCfg.badge}`}>
                              {isKannada ? fuCfg.kn : fuCfg.en}
                            </span>
                          )}
                        </span>
                      </div>
                    )}
                  </div>
                )}

                {/* 5. Result Section */}
                {(resultCfg || parsedRes.text) && (
                  <div className="p-2.5 rounded-xl bg-teal-50/60 dark:bg-teal-950/20 border border-teal-200/50 dark:border-teal-900/40 text-xs flex items-start gap-2">
                    <CheckBadgeIcon className="w-4 h-4 text-teal-600 dark:text-teal-400 shrink-0 mt-0.5" />
                    <div className="space-y-1">
                      <div className="flex items-center gap-1.5">
                        <span className="font-black text-teal-900 dark:text-teal-300 text-[11px] uppercase tracking-wider">
                          {isKannada ? 'ಫಲಿತಾಂಶ:' : 'Result:'}
                        </span>
                        {resultCfg && (
                          <span className={`text-[10px] font-black uppercase px-2 py-0.2 rounded-full ${resultCfg.badge}`}>
                            {isKannada ? resultCfg.kn : resultCfg.en}
                          </span>
                        )}
                      </div>
                      {parsedRes.text && (
                        <p className="text-stone-700 dark:text-stone-300">
                          {parsedRes.text}
                        </p>
                      )}
                    </div>
                  </div>
                )}

                {/* Farmer Notes */}
                {mem.farmerNotes && (
                  <div className="text-xs text-stone-500 dark:text-stone-400 italic bg-stone-50 dark:bg-stone-850/40 p-2 rounded-lg border border-stone-100 dark:border-stone-800/60">
                    <span className="font-semibold not-italic text-stone-600 dark:text-stone-300 mr-1">
                      {isKannada ? 'ಟಿಪ್ಪಣಿ:' : 'Notes:'}
                    </span>
                    {mem.farmerNotes}
                  </div>
                )}

                {/* Quick Status Bar & Details Link */}
                <div className="pt-2 border-t border-stone-100 dark:border-stone-800/80 flex flex-wrap items-center justify-between gap-2 text-[11px]">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-stone-400 font-medium mr-1">
                      {isKannada ? 'ಸ್ಥಿತಿ ಬದಲಾಯಿಸಿ:' : 'Status:'}
                    </span>
                    {(['open', 'in_progress', 'monitoring', 'resolved'] as FarmMemoryStatus[]).map((st) => {
                      const cfg = STATUS_CONFIG[st];
                      const isCurr = mem.status === st;
                      return (
                        <button
                          key={st}
                          onClick={() => handleQuickStatusChange(mem.id, st)}
                          className={`min-h-[36px] px-2.5 py-1 rounded-md font-bold transition-all cursor-pointer text-[10px] ${
                            isCurr 
                              ? cfg.badge 
                              : 'text-stone-500 dark:text-stone-400 hover:bg-stone-100 dark:hover:bg-stone-800 border border-transparent'
                          }`}
                        >
                          {isKannada ? cfg.kn : cfg.en}
                        </button>
                      );
                    })}
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      id={`btn-card-record-action-${mem.id}`}
                      onClick={() => openEditModal(mem)}
                      className="min-h-[36px] px-2.5 py-1 rounded-lg text-amber-800 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/40 hover:bg-amber-100 dark:hover:bg-amber-900/60 font-bold text-[11px] flex items-center gap-1 border border-amber-200 dark:border-amber-900/50 transition-colors cursor-pointer"
                    >
                      <WrenchScrewdriverIcon className="w-3.5 h-3.5" />
                      <span>{isKannada ? 'ಕ್ರಮ ದಾಖಲಿಸಿ' : 'Record Action'}</span>
                    </button>

                    <button
                      type="button"
                      id={`btn-card-full-details-${mem.id}`}
                      onClick={() => setSelectedDetailMemory(mem)}
                      className="text-[11px] font-bold text-green-700 dark:text-green-400 hover:underline flex items-center gap-1 min-h-[36px] cursor-pointer"
                    >
                      <span>{isKannada ? 'ಪೂರ್ಣ ವಿವರಗಳು' : 'Full Details'}</span>
                      <ChevronRightIcon className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </motion.div>
            );
          })}
        </div>
      )}

      {/* =============================================================== */}
      {/* 7. MEMORY DETAIL VIEW MODAL */}
      {/* =============================================================== */}
      <AnimatePresence>
        {selectedDetailMemory && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/60 backdrop-blur-xs overflow-y-auto">
            <motion.div
              ref={detailModalRef}
              role="dialog"
              aria-modal="true"
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-white dark:bg-stone-900 rounded-3xl p-5 sm:p-6 w-full max-w-2xl border border-stone-200 dark:border-stone-800 shadow-2xl max-h-[92vh] flex flex-col my-auto"
            >
              {/* Detail Header */}
              <div className="flex items-start justify-between pb-3 border-b border-stone-200 dark:border-stone-800 shrink-0 gap-2">
                <div>
                  <div className="flex flex-wrap items-center gap-2 mb-1">
                    {(() => {
                      const ec = EVENT_CONFIG[selectedDetailMemory.eventType] || EVENT_CONFIG.problem;
                      const Icon = ec.icon;
                      return (
                        <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg text-[10px] font-black uppercase tracking-wider border ${ec.bg} ${ec.text} ${ec.border}`}>
                          <Icon className="w-3.5 h-3.5" />
                          {isKannada ? ec.kn : ec.en}
                        </span>
                      );
                    })()}
                    <span className="text-xs font-bold text-stone-600 dark:text-stone-300 bg-stone-100 dark:bg-stone-800 px-2 py-0.5 rounded-md">
                      {selectedDetailMemory.crop}
                    </span>
                    <span className="text-[11px] text-stone-400 font-mono">
                      {formatDate(selectedDetailMemory.createdAt)}
                    </span>
                  </div>
                  <h3 className="text-base sm:text-lg font-black text-stone-900 dark:text-white leading-snug">
                    {selectedDetailMemory.title}
                  </h3>
                </div>

                <button
                  onClick={() => setSelectedDetailMemory(null)}
                  className="p-1.5 rounded-xl text-stone-400 hover:text-stone-700 dark:hover:text-white min-h-[44px] min-w-[44px] flex items-center justify-center cursor-pointer"
                >
                  <XMarkIcon className="w-5 h-5" />
                </button>
              </div>

              {/* Detail Content (Scrollable) */}
              <div className="overflow-y-auto flex-1 py-4 space-y-4 pr-1">
                {/* Status and Follow-up pills */}
                <div className="flex flex-wrap items-center gap-2">
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs text-stone-400 font-medium">
                      {isKannada ? 'ಪ್ರಸ್ತುತ ಸ್ಥಿತಿ:' : 'Current Status:'}
                    </span>
                    {(() => {
                      const sc = STATUS_CONFIG[selectedDetailMemory.status] || STATUS_CONFIG.open;
                      return (
                        <span className={`text-xs font-black uppercase tracking-wider px-3 py-1 rounded-full ${sc.badge}`}>
                          {isKannada ? sc.kn : sc.en}
                        </span>
                      );
                    })()}
                  </div>

                  {selectedDetailMemory.followUpDate && (() => {
                    const fu = getFollowUpStatus(selectedDetailMemory.followUpDate, selectedDetailMemory.status);
                    const fuCfg = fu ? FOLLOW_UP_CONFIG[fu] : null;
                    if (!fuCfg) return null;
                    return (
                      <div className="flex items-center gap-1.5">
                        <span className="text-xs text-stone-400 font-medium">
                          {isKannada ? 'ಫಾಲೋ-ಅಪ್ ಸ್ಥಿತಿ:' : 'Follow-up Status:'}
                        </span>
                        <span className={`text-xs font-black uppercase tracking-wider px-3 py-1 rounded-full ${fuCfg.badge}`}>
                          {isKannada ? fuCfg.kn : fuCfg.en}
                        </span>
                      </div>
                    );
                  })()}
                </div>

                {/* Full Description */}
                {selectedDetailMemory.description && (
                  <div>
                    <h4 className="text-[11px] font-black uppercase tracking-wider text-stone-500 dark:text-stone-400 mb-1">
                      {isKannada ? 'ವಿವರವಾದ ಲಕ್ಷಣಗಳು ಮತ್ತು ವಿವರಣೆ' : 'Detailed Description'}
                    </h4>
                    <p className="text-xs sm:text-sm text-stone-800 dark:text-stone-200 bg-stone-50 dark:bg-stone-850 p-3 rounded-xl border border-stone-200/70 dark:border-stone-800 whitespace-pre-wrap leading-relaxed">
                      {selectedDetailMemory.description}
                    </p>
                  </div>
                )}

                {/* Action Taken & Treatment Used */}
                {(selectedDetailMemory.actionTaken || selectedDetailMemory.treatmentUsed || selectedDetailMemory.followUpDate) && (
                  <div className="p-3.5 rounded-2xl bg-stone-50 dark:bg-stone-850/70 border border-stone-200/80 dark:border-stone-800 space-y-2">
                    {selectedDetailMemory.actionTaken && (
                      <div>
                        <span className="block text-[10px] font-black uppercase tracking-wider text-stone-500">
                          {isKannada ? 'ಕೈಗೊಂಡ ಕ್ರಮ (Action Taken)' : 'Action Taken'}
                        </span>
                        <span className="text-xs sm:text-sm text-stone-900 dark:text-white font-medium">
                          {selectedDetailMemory.actionTaken}
                        </span>
                      </div>
                    )}

                    {selectedDetailMemory.treatmentUsed && (
                      <div>
                        <span className="block text-[10px] font-black uppercase tracking-wider text-stone-500">
                          {isKannada ? 'ಬಳಸಿದ ಔಷಧಿ / ಗೊಬ್ಬರ / ಉಪಚಾರ (Treatment Used)' : 'Treatment Used'}
                        </span>
                        <span className="text-xs sm:text-sm text-stone-900 dark:text-white font-medium">
                          {selectedDetailMemory.treatmentUsed}
                        </span>
                      </div>
                    )}

                    {selectedDetailMemory.followUpDate && (
                      <div>
                        <span className="block text-[10px] font-black uppercase tracking-wider text-stone-500">
                          {isKannada ? 'ಮುಂದಿನ ಪರಿಶೀಲನೆ ದಿನಾಂಕ (Follow-Up Date)' : 'Follow-Up Date'}
                        </span>
                        <span className="text-xs sm:text-sm text-purple-700 dark:text-purple-300 font-bold font-mono">
                          {formatDate(selectedDetailMemory.followUpDate)}
                        </span>
                      </div>
                    )}
                  </div>
                )}

                {/* Result Section */}
                {(() => {
                  const parsed = parseResult(selectedDetailMemory.result);
                  const resCfg = parsed.state ? RESULT_CONFIG[parsed.state] : null;
                  if (!resCfg && !parsed.text) return null;

                  return (
                    <div className="p-3.5 rounded-2xl bg-teal-50/60 dark:bg-teal-950/20 border border-teal-200/70 dark:border-teal-900/40 space-y-1.5">
                      <div className="flex items-center gap-2">
                        <CheckBadgeIcon className="w-5 h-5 text-teal-600 dark:text-teal-400" />
                        <span className="text-xs font-black uppercase tracking-wider text-teal-900 dark:text-teal-200">
                          {isKannada ? 'ದಾಖಲಾದ ಫಲಿತಾಂಶ (Recorded Result)' : 'Recorded Result'}
                        </span>
                        {resCfg && (
                          <span className={`text-[10px] font-black uppercase px-2.5 py-0.5 rounded-full ${resCfg.badge}`}>
                            {isKannada ? resCfg.kn : resCfg.en}
                          </span>
                        )}
                      </div>
                      {parsed.text && (
                        <p className="text-xs sm:text-sm text-stone-800 dark:text-stone-200 pl-7">
                          {parsed.text}
                        </p>
                      )}
                    </div>
                  );
                })()}

                {/* Farmer Notes */}
                {selectedDetailMemory.farmerNotes && (
                  <div>
                    <h4 className="text-[11px] font-black uppercase tracking-wider text-stone-500 dark:text-stone-400 mb-1">
                      {isKannada ? 'ರೈತರ ವೈಯಕ್ತಿಕ ಟಿಪ್ಪಣಿ (Farmer Notes)' : 'Farmer Notes'}
                    </h4>
                    <p className="text-xs text-stone-700 dark:text-stone-300 bg-stone-50 dark:bg-stone-850 p-3 rounded-xl border border-stone-200/70 dark:border-stone-800 italic">
                      {selectedDetailMemory.farmerNotes}
                    </p>
                  </div>
                )}

                {/* Photo in Detail View */}
                {selectedDetailMemory.photoUrl && (
                  <div>
                    <h4 className="text-[11px] font-black uppercase tracking-wider text-stone-500 dark:text-stone-400 mb-1">
                      {isKannada ? 'ಲಗತ್ತಿಸಲಾದ ಫೋಟೋ' : 'Attached Photo'}
                    </h4>
                    <div 
                      onClick={() => setPreviewPhotoUrl(selectedDetailMemory.photoUrl || null)}
                      className="relative rounded-2xl overflow-hidden border border-stone-200 dark:border-stone-800 max-w-sm cursor-pointer group"
                    >
                      <img
                        src={selectedDetailMemory.photoUrl}
                        alt={selectedDetailMemory.title}
                        referrerPolicy="no-referrer"
                        className="w-full h-48 object-cover group-hover:scale-105 transition-transform"
                      />
                      <div className="absolute inset-0 bg-black/20 group-hover:bg-black/10 flex items-end p-2 transition-all">
                        <span className="text-[10px] font-bold text-white bg-black/60 px-2.5 py-1 rounded-lg backdrop-blur-xs flex items-center gap-1">
                          <PhotoIcon className="w-3.5 h-3.5" />
                          {isKannada ? 'ದೊಡ್ಡದಾಗಿ ವೀಕ್ಷಿಸಿ (Enlarge)' : 'Click to enlarge'}
                        </span>
                      </div>
                    </div>
                  </div>
                )}

                {/* ======================================================= */}
                {/* 6. RELATED MEMORY GROUPING */}
                {/* ======================================================= */}
                <div className="pt-3 border-t border-stone-200 dark:border-stone-800">
                  <h4 className="text-[11px] font-black uppercase tracking-wider text-stone-500 dark:text-stone-400 mb-2 flex items-center justify-between">
                    <span>{isKannada ? 'ಸಂಬಂಧಿತ ನೆನಪುಗಳ ದಾಖಲೆ (Related Farm Records)' : 'Related Farm Records'}</span>
                    <span className="text-[10px] font-normal text-stone-400">
                      {isKannada ? `ಬೆಳೆ: ${selectedDetailMemory.crop}` : `Crop: ${selectedDetailMemory.crop}`}
                    </span>
                  </h4>

                  {(() => {
                    const related = getRelatedMemories(selectedDetailMemory);
                    if (related.length === 0) {
                      return (
                        <div className="p-3 rounded-xl bg-stone-50 dark:bg-stone-850/50 border border-stone-200/60 dark:border-stone-800 text-stone-400 text-xs text-center">
                          {isKannada ? 'ಈ ಬೆಳೆಗೆ ಯಾವುದೇ ಇತರೆ ಸಂಬಂಧಿತ ದಾಖಲೆಗಳಿಲ್ಲ.' : 'No other records found for this crop.'}
                        </div>
                      );
                    }

                    return (
                      <div className="space-y-2">
                        {related.map(r => {
                          const recEvent = EVENT_CONFIG[r.eventType] || EVENT_CONFIG.problem;
                          const recStatus = STATUS_CONFIG[r.status] || STATUS_CONFIG.open;
                          return (
                            <div
                              key={r.id}
                              onClick={() => setSelectedDetailMemory(r)}
                              className="p-2.5 rounded-xl bg-stone-50 dark:bg-stone-850 border border-stone-200/70 dark:border-stone-800 hover:border-green-600 dark:hover:border-green-500 cursor-pointer transition-all flex items-center justify-between gap-2 group"
                            >
                              <div className="flex items-center gap-2 min-w-0">
                                <span className={`text-[9px] font-black uppercase px-2 py-0.5 rounded-md border shrink-0 ${recEvent.bg} ${recEvent.text} ${recEvent.border}`}>
                                  {isKannada ? recEvent.kn : recEvent.en}
                                </span>
                                <span className="text-xs font-bold text-stone-900 dark:text-white truncate group-hover:text-green-700 dark:group-hover:text-green-400">
                                  {r.title}
                                </span>
                              </div>
                              <div className="flex items-center gap-2 shrink-0">
                                <span className={`text-[9px] font-black uppercase px-2 py-0.5 rounded-full ${recStatus.badge}`}>
                                  {isKannada ? recStatus.kn : recStatus.en}
                                </span>
                                <span className="text-[10px] text-stone-400 font-mono">
                                  {formatDate(r.createdAt)}
                                </span>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    );
                  })()}
                </div>
              </div>

              {/* Detail Footer Actions */}
              <div className="pt-3 border-t border-stone-200 dark:border-stone-800 flex flex-wrap items-center justify-between gap-2 shrink-0">
                <div className="flex items-center gap-1.5">
                  <span className="text-xs text-stone-400 font-medium mr-1">
                    {isKannada ? 'ಸ್ಥಿತಿ:' : 'Status:'}
                  </span>
                  {(['open', 'in_progress', 'monitoring', 'resolved'] as FarmMemoryStatus[]).map((st) => {
                    const cfg = STATUS_CONFIG[st];
                    const isCurr = selectedDetailMemory.status === st;
                    return (
                      <button
                        key={st}
                        onClick={() => handleQuickStatusChange(selectedDetailMemory.id, st)}
                        className={`min-h-[44px] px-2.5 py-1 rounded-md font-bold transition-all cursor-pointer text-[10px] ${
                          isCurr 
                            ? cfg.badge 
                            : 'text-stone-500 dark:text-stone-400 hover:bg-stone-100 dark:hover:bg-stone-800 border border-transparent'
                        }`}
                      >
                        {isKannada ? cfg.kn : cfg.en}
                      </button>
                    );
                  })}
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    id="btn-record-action-outcome"
                    onClick={() => {
                      const m = selectedDetailMemory;
                      setSelectedDetailMemory(null);
                      openEditModal(m);
                    }}
                    className="min-h-[44px] px-3.5 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer shadow-xs"
                  >
                    <WrenchScrewdriverIcon className="w-4 h-4" />
                    <span>{isKannada ? 'ಕ್ರಮ / ಫಲಿತಾಂಶ ದಾಖಲಿಸಿ' : 'Record Action / Outcome'}</span>
                  </button>

                  <button
                    type="button"
                    id="btn-edit-memory-detail"
                    onClick={() => {
                      const m = selectedDetailMemory;
                      setSelectedDetailMemory(null);
                      openEditModal(m);
                    }}
                    className="min-h-[44px] px-3 py-2 rounded-xl bg-stone-100 dark:bg-stone-800 hover:bg-stone-200 text-stone-800 dark:text-stone-200 text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer"
                  >
                    <PencilSquareIcon className="w-4 h-4" />
                    <span>{isKannada ? 'ತಿದ್ದುಪಡಿ ಮಾಡಿ' : 'Edit'}</span>
                  </button>

                  <button
                    onClick={() => {
                      const id = selectedDetailMemory.id;
                      setDeletingMemoryId(id);
                    }}
                    className="min-h-[44px] px-3 py-2 rounded-xl bg-rose-50 dark:bg-rose-950/30 hover:bg-rose-100 text-rose-600 dark:text-rose-400 text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer"
                  >
                    <TrashIcon className="w-4 h-4" />
                    <span>{isKannada ? 'ಅಳಿಸಿ' : 'Delete'}</span>
                  </button>

                  <button
                    onClick={() => setSelectedDetailMemory(null)}
                    className="min-h-[44px] px-4 py-2 rounded-xl bg-stone-200 dark:bg-stone-700 hover:bg-stone-300 text-stone-800 dark:text-white text-xs font-bold transition-all cursor-pointer"
                  >
                    {isKannada ? 'ಮುಚ್ಚಿ' : 'Close'}
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* =============================================================== */}
      {/* ADD / EDIT MEMORY MODAL */}
      {/* =============================================================== */}
      <AnimatePresence>
        {isModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/60 backdrop-blur-xs overflow-y-auto">
            <motion.div
              ref={addEditModalRef}
              role="dialog"
              aria-modal="true"
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.96 }}
              className="bg-white dark:bg-stone-900 rounded-3xl p-5 sm:p-6 w-full max-w-lg border border-stone-200 dark:border-stone-800 shadow-2xl max-h-[92vh] flex flex-col my-auto"
            >
              {/* Modal Header */}
              <div className="flex items-center justify-between pb-3 border-b border-stone-200 dark:border-stone-800 shrink-0">
                <h3 className="text-base font-black text-stone-900 dark:text-white flex items-center gap-2">
                  <DocumentTextIcon className="w-5 h-5 text-green-700 dark:text-green-500" />
                  <span>
                    {editingMemoryId 
                      ? (isKannada ? 'ಜಮೀನಿನ ನೆನಪು ನವೀಕರಿಸಿ (Update Farm Memory)' : 'Update Farm Memory')
                      : (isKannada ? 'ಹೊಸ ನೆನಪು ದಾಖಲಿಸಿ' : 'Add Farm Memory')}
                  </span>
                </h3>
                <button
                  onClick={() => {
                    setIsModalOpen(false);
                    onClearInitialMemory?.();
                  }}
                  className="p-1.5 rounded-xl text-stone-400 hover:text-stone-700 dark:hover:text-white min-h-[44px] min-w-[44px] flex items-center justify-center"
                >
                  <XMarkIcon className="w-5 h-5" />
                </button>
              </div>

              {/* Modal Form Content */}
              <form onSubmit={handleSaveMemory} className="overflow-y-auto flex-1 py-4 space-y-4 pr-1">
                {errorMsg && (
                  <div 
                    id="farm-memory-modal-error"
                    role="alert"
                    aria-live="assertive"
                    className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-900 text-rose-800 dark:text-rose-300 text-xs flex items-center gap-2"
                  >
                    <ExclamationTriangleIcon className="w-4 h-4 shrink-0 text-rose-600" />
                    <span className="flex-1 font-medium">{errorMsg}</span>
                    <button 
                      type="button" 
                      onClick={() => setErrorMsg(null)} 
                      aria-label={isKannada ? 'ದೋಷ ಸಂದೇಶ ಮುಚ್ಚಿ' : 'Dismiss error'}
                      className="text-rose-500 hover:text-rose-700 p-1 min-h-[44px] min-w-[44px] flex items-center justify-center cursor-pointer"
                    >
                      <XMarkIcon className="w-4 h-4" />
                    </button>
                  </div>
                )}
                {/* Current Problem Context Card (when updating an existing memory) */}
                {editingMemoryId && (
                  <div id="memory-context-current-problem" className="p-3.5 rounded-2xl bg-amber-50/80 dark:bg-amber-950/30 border border-amber-200/80 dark:border-amber-900/50 space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-black uppercase tracking-wider text-amber-800 dark:text-amber-400">
                        {isKannada ? 'ಪ್ರಸ್ತುತ ಸಮಸ್ಯೆ / ನೆನಪಿನ ಹಿನ್ನೆಲೆ (Current Problem)' : 'Current Problem Context'}
                      </span>
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-200/70 dark:bg-amber-900/60 text-amber-900 dark:text-amber-200">
                        {formCrop}
                      </span>
                    </div>
                    <div className="text-xs font-bold text-stone-900 dark:text-white">
                      {formTitle}
                    </div>
                    {formDescription && (
                      <div className="text-xs text-stone-600 dark:text-stone-300 line-clamp-2">
                        {formDescription}
                      </div>
                    )}
                  </div>
                )}
                {/* Crop & Event Type in 2-col */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">
                      {isKannada ? 'ಬೆಳೆ (Crop) *' : 'Crop *'}
                    </label>
                    <input
                      type="text"
                      value={formCrop}
                      onChange={(e) => setFormCrop(e.target.value)}
                      placeholder={farmProfile.crop}
                      className="w-full px-3 py-2.5 rounded-xl text-xs bg-stone-50 dark:bg-stone-850 border border-stone-200 dark:border-stone-700 text-stone-900 dark:text-white focus:outline-hidden focus:border-green-600 min-h-[44px]"
                      required
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">
                      {isKannada ? 'ಘಟನೆಯ ಪ್ರಕಾರ (Event Type) *' : 'Event Type *'}
                    </label>
                    <select
                      value={formEventType}
                      onChange={(e) => setFormEventType(e.target.value as FarmMemoryEventType)}
                      className="w-full px-3 py-2.5 rounded-xl text-xs bg-stone-50 dark:bg-stone-850 border border-stone-200 dark:border-stone-700 text-stone-900 dark:text-white focus:outline-hidden focus:border-green-600 min-h-[44px]"
                      required
                    >
                      <option value="problem">{isKannada ? 'ಸಮಸ್ಯೆ (Problem)' : 'Problem'}</option>
                      <option value="observation">{isKannada ? 'ವೀಕ್ಷಣೆ (Observation)' : 'Observation'}</option>
                      <option value="treatment">{isKannada ? 'ಉಪಚಾರ / ಔಷಧಿ (Treatment)' : 'Treatment'}</option>
                      <option value="action">{isKannada ? 'ಕೈಗೊಂಡ ಕ್ರಮ (Action)' : 'Action'}</option>
                      <option value="follow-up">{isKannada ? 'ಫಾಲೋ-ಅಪ್ (Follow-up)' : 'Follow-up'}</option>
                      <option value="result">{isKannada ? 'ಫಲಿತಾಂಶ (Result)' : 'Result'}</option>
                    </select>
                  </div>
                </div>

                {/* Title */}
                <div>
                  <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">
                    {isKannada ? 'ಶೀರ್ಷಿಕೆ (Title) *' : 'Title *'}
                  </label>
                  <input
                    type="text"
                    value={formTitle}
                    onChange={(e) => setFormTitle(e.target.value)}
                    placeholder={isKannada ? 'ಉದಾ: ಎಲೆ ಹಳದಿಯಾಗುವುದು, ಕೊಳೆ ರೋಗದ ಲಕ್ಷಣ...' : 'e.g. Yellowing leaves, root grub symptoms...'}
                    className="w-full px-3 py-2.5 rounded-xl text-xs bg-stone-50 dark:bg-stone-850 border border-stone-200 dark:border-stone-700 text-stone-900 dark:text-white focus:outline-hidden focus:border-green-600 min-h-[44px]"
                    required
                    id="input-memory-title"
                  />
                </div>

                {/* Description */}
                <div>
                  <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">
                    {isKannada ? 'ವಿವರಣೆ (Description)' : 'Description'}
                  </label>
                  <textarea
                    rows={3}
                    value={formDescription}
                    onChange={(e) => setFormDescription(e.target.value)}
                    placeholder={isKannada ? 'ವಿವರವಾದ ಲಕ್ಷಣಗಳು, ಹಾನಿಯ ಪ್ರಮಾಣ...' : 'Symptoms observed, severity, affected trees...'}
                    className="w-full px-3 py-2 rounded-xl text-xs bg-stone-50 dark:bg-stone-850 border border-stone-200 dark:border-stone-700 text-stone-900 dark:text-white focus:outline-hidden focus:border-green-600 resize-none"
                    id="input-memory-description"
                  />
                </div>

                {/* Status Picker */}
                <div>
                  <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">
                    {isKannada ? 'ಸ್ಥಿತಿ (Status)' : 'Status'}
                  </label>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {(['open', 'in_progress', 'monitoring', 'resolved'] as FarmMemoryStatus[]).map((st) => {
                      const cfg = STATUS_CONFIG[st];
                      const isSel = formStatus === st;
                      return (
                        <button
                          type="button"
                          key={st}
                          id={`btn-status-${st}`}
                          onClick={() => setFormStatus(st)}
                          className={`min-h-[44px] px-3 py-2 rounded-xl text-xs font-bold border transition-all cursor-pointer text-center ${
                            isSel
                              ? 'bg-green-700 text-white border-green-700 shadow-xs'
                              : 'bg-stone-50 dark:bg-stone-850 text-stone-700 dark:text-stone-300 border-stone-200 dark:border-stone-700'
                          }`}
                        >
                          {isKannada ? cfg.kn : cfg.en}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Action Taken & Treatment Used */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">
                      {isKannada ? 'ಕೈಗೊಂಡ ಕ್ರಮ (Action Taken)' : 'Action Taken'}
                    </label>
                    <input
                      type="text"
                      id="input-action-taken"
                      value={formActionTaken}
                      onChange={(e) => setFormActionTaken(e.target.value)}
                      placeholder={isKannada ? 'ಉದಾ: ಬೋರ್ಡೋ ದ್ರಾವಣ ಸಿಂಪಡಣೆ' : 'e.g. Sprayed 1% Bordeaux mixture'}
                      className="w-full px-3 py-2.5 rounded-xl text-xs bg-stone-50 dark:bg-stone-850 border border-stone-200 dark:border-stone-700 text-stone-900 dark:text-white focus:outline-hidden focus:border-green-600 min-h-[44px]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">
                      {isKannada ? 'ಬಳಸಿದ ಔಷಧಿ / ಗೊಬ್ಬರ (Treatment)' : 'Treatment / Remedy'}
                    </label>
                    <input
                      type="text"
                      id="input-treatment-used"
                      value={formTreatmentUsed}
                      onChange={(e) => setFormTreatmentUsed(e.target.value)}
                      placeholder={isKannada ? 'ಉದಾ: ಟ್ರೈಕೋಡರ್ಮಾ 50 ಗ್ರಾಂ / ಗಿಡ' : 'e.g. Trichoderma viride 50g/palm'}
                      className="w-full px-3 py-2.5 rounded-xl text-xs bg-stone-50 dark:bg-stone-850 border border-stone-200 dark:border-stone-700 text-stone-900 dark:text-white focus:outline-hidden focus:border-green-600 min-h-[44px]"
                    />
                  </div>
                </div>

                {/* Follow-Up Date */}
                <div>
                  <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">
                    {isKannada ? 'ಮುಂದಿನ ಪರಿಶೀಲನೆ ದಿನಾಂಕ (Follow-up Date)' : 'Follow-up Date'}
                  </label>
                  <input
                    type="date"
                    id="input-followup-date"
                    value={formFollowUpDate}
                    onChange={(e) => setFormFollowUpDate(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl text-xs bg-stone-50 dark:bg-stone-850 border border-stone-200 dark:border-stone-700 text-stone-900 dark:text-white focus:outline-hidden focus:border-green-600 min-h-[44px]"
                  />
                </div>

                {/* 5. RESULT TRACKING SECTION */}
                <div className="p-3.5 rounded-2xl bg-teal-50/50 dark:bg-teal-950/20 border border-teal-200/60 dark:border-teal-900/40 space-y-2.5">
                  <label className="block text-xs font-black text-teal-900 dark:text-teal-300">
                    {isKannada ? 'ವಾಸ್ತವಿಕ ಫಲಿತಾಂಶ ಟ್ರ್ಯಾಕಿಂಗ್ (Factual Result Tracking)' : 'Factual Result Tracking'}
                  </label>
                  
                  {/* Result State Selector */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {(['improved', 'no_change', 'worsened', 'resolved'] as FarmMemoryResultState[]).map((rs) => {
                      const cfg = RESULT_CONFIG[rs];
                      const isSel = formResultState === rs;
                      return (
                        <button
                          type="button"
                          key={rs}
                          id={`btn-result-${rs}`}
                          onClick={() => setFormResultState(isSel ? '' : rs)}
                          className={`min-h-[44px] px-2.5 py-1.5 rounded-xl text-xs font-bold border transition-all cursor-pointer text-center ${
                            isSel
                              ? `${cfg.badge} shadow-xs scale-[1.02]`
                              : 'bg-white dark:bg-stone-850 text-stone-700 dark:text-stone-300 border-stone-200 dark:border-stone-700'
                          }`}
                        >
                          {isKannada ? cfg.kn : cfg.en}
                        </button>
                      );
                    })}
                  </div>

                  {/* Result Notes */}
                  <input
                    type="text"
                    id="input-result-notes"
                    value={formResultNotes}
                    onChange={(e) => setFormResultNotes(e.target.value)}
                    placeholder={isKannada ? 'ಫಲಿತಾಂಶದ ವಿವರ (ಉದಾ: ರೋಗದ ಲಕ್ಷಣ ನಿಂತಿದೆ...)' : 'Result explanation (e.g. Symptoms stopped spreading...)'}
                    className="w-full px-3 py-2 rounded-xl text-xs bg-white dark:bg-stone-850 border border-teal-200/70 dark:border-teal-900/50 text-stone-900 dark:text-white focus:outline-hidden focus:border-teal-600 min-h-[44px]"
                  />
                </div>

                {/* Farmer Notes */}
                <div>
                  <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">
                    {isKannada ? 'ರೈತರ ವೈಯಕ್ತಿಕ ಟಿಪ್ಪಣಿ (Farmer Notes)' : 'Farmer Notes'}
                  </label>
                  <input
                    type="text"
                    id="input-farmer-notes"
                    value={formFarmerNotes}
                    onChange={(e) => setFormFarmerNotes(e.target.value)}
                    placeholder={isKannada ? 'ಹೆಚ್ಚುವರಿ ಮಾಹಿತಿ ಅಥವಾ ಖರ್ಚು ವಿವರ...' : 'Additional observations, cost notes...'}
                    className="w-full px-3 py-2.5 rounded-xl text-xs bg-stone-50 dark:bg-stone-850 border border-stone-200 dark:border-stone-700 text-stone-900 dark:text-white focus:outline-hidden focus:border-green-600 min-h-[44px]"
                  />
                </div>

                {/* Optional Photo Attachment */}
                <div>
                  <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1 flex items-center justify-between">
                    <span>{isKannada ? 'ಫೋಟೋ ಲಗತ್ತಿಸಿ (ಐಚ್ಛಿಕ - Optional Photo)' : 'Attach Photo (Optional)'}</span>
                    {formPhotoUrl && (
                      <button
                        type="button"
                        onClick={() => setFormPhotoUrl('')}
                        className="text-[10px] text-rose-500 hover:text-rose-700 cursor-pointer min-h-[32px] flex items-center"
                      >
                        {isKannada ? 'ತೆಗೆದುಹಾಕಿ' : 'Remove Photo'}
                      </button>
                    )}
                  </label>

                  {formPhotoUrl ? (
                    <div className="relative rounded-xl overflow-hidden border border-stone-200 dark:border-stone-700 max-w-xs">
                      <img
                        src={formPhotoUrl}
                        alt="Preview"
                        referrerPolicy="no-referrer"
                        className="w-full h-32 object-cover"
                      />
                    </div>
                  ) : (
                    <div className="flex items-center gap-2">
                      <label className="min-h-[44px] px-3 py-2 rounded-xl bg-stone-100 dark:bg-stone-800 hover:bg-stone-200 dark:hover:bg-stone-700 text-stone-700 dark:text-stone-300 text-xs font-bold cursor-pointer transition-all flex items-center gap-1.5 border border-stone-200 dark:border-stone-700">
                        <PhotoIcon className="w-4 h-4" />
                        <span>{isKannada ? 'ಗ್ಯಾಲರಿಯಿಂದ ಆರಿಸಿ' : 'Choose Photo'}</span>
                        <input
                          type="file"
                          accept="image/*"
                          onChange={handlePhotoUpload}
                          className="hidden"
                        />
                      </label>
                      <span className="text-[10px] text-stone-400">
                        {isKannada ? 'ಗರಿಷ್ಠ 2MB' : 'Max 2MB'}
                      </span>
                    </div>
                  )}

                  {photoError && (
                    <div 
                      id="farm-memory-photo-error"
                      role="alert"
                      aria-live="assertive"
                      className="p-2.5 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 rounded-xl flex items-center justify-between gap-2 text-rose-700 dark:text-rose-300 text-xs font-semibold"
                    >
                      <span id="farm-memory-photo-error-text">{photoError}</span>
                      <button 
                        type="button" 
                        id="dismiss-photo-error-btn"
                        onClick={() => setPhotoError(null)}
                        aria-label={isKannada ? 'ದೋಷ ಸಂದೇಶ ಮುಚ್ಚಿ' : 'Dismiss photo error'}
                        className="text-rose-500 hover:text-rose-700 font-bold px-2 min-h-[44px] min-w-[44px] flex items-center justify-center cursor-pointer"
                      >
                        ✕
                      </button>
                    </div>
                  )}
                </div>

                {/* Modal Footer Buttons */}
                <div className="pt-3 border-t border-stone-200 dark:border-stone-800 flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setIsModalOpen(false);
                      onClearInitialMemory?.();
                    }}
                    className="min-h-[44px] px-4 py-2 rounded-xl text-xs font-bold text-stone-600 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800 transition-all cursor-pointer"
                  >
                    {isKannada ? 'ರದ್ದುಮಾಡಿ' : 'Cancel'}
                  </button>
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    id={editingMemoryId ? 'btn-save-memory-update' : 'btn-submit-memory'}
                    className="min-h-[44px] px-5 py-2 rounded-xl bg-green-700 hover:bg-green-800 text-white text-xs font-black shadow-md transition-all flex items-center gap-2 cursor-pointer disabled:opacity-50"
                  >
                    {isSubmitting && <ArrowPathIcon className="w-4 h-4 animate-spin" />}
                    <span>
                      {editingMemoryId 
                        ? (isKannada ? 'ನವೀಕರಣ ಉಳಿಸಿ (Save Update)' : 'Save Update')
                        : (isKannada ? 'ನೆನಪು ದಾಖಲಿಸಿ' : 'Add Memory')}
                    </span>
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* =============================================================== */}
      {/* DELETE CONFIRMATION DIALOG */}
      {/* =============================================================== */}
      <AnimatePresence>
        {deletingMemoryId && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
            <motion.div
              ref={deleteModalRef}
              role="dialog"
              aria-modal="true"
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-white dark:bg-stone-900 rounded-2xl p-5 max-w-sm w-full border border-stone-200 dark:border-stone-800 shadow-2xl text-center"
            >
              <div className="w-12 h-12 rounded-full bg-rose-100 dark:bg-rose-950/50 text-rose-600 dark:text-rose-400 flex items-center justify-center mx-auto mb-3">
                <TrashIcon className="w-6 h-6" />
              </div>
              <h4 className="text-sm font-black text-stone-900 dark:text-white mb-1">
                {isKannada ? 'ನೆನಪನ್ನು ಅಳಿಸಬೇಕೆ?' : 'Delete Farm Memory?'}
              </h4>
              <p className="text-xs text-stone-500 dark:text-stone-400 mb-4 leading-relaxed">
                {isKannada 
                  ? 'ಈ ದಾಖಲೆಯನ್ನು ಶಾಶ್ವತವಾಗಿ ಅಳಿಸಲಾಗುವುದು. ಇದನ್ನು ಮರಳಿ ಪಡೆಯಲು ಸಾಧ್ಯವಿಲ್ಲ.'
                  : 'This record will be permanently deleted. This action cannot be undone.'}
              </p>
              <div className="flex items-center justify-center gap-2">
                <button
                  onClick={() => setDeletingMemoryId(null)}
                  className="min-h-[44px] px-4 py-2 rounded-xl text-xs font-bold text-stone-600 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800 cursor-pointer"
                >
                  {isKannada ? 'ಬೇಡ' : 'Cancel'}
                </button>
                <button
                  onClick={handleDeleteMemory}
                  disabled={isDeleting}
                  id="btn-confirm-delete-memory"
                  className="min-h-[44px] px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-black shadow-xs cursor-pointer disabled:opacity-50 flex items-center gap-1.5"
                >
                  {isDeleting && <ArrowPathIcon className="w-3.5 h-3.5 animate-spin" />}
                  <span>{isKannada ? 'ಹೌದು, ಅಳಿಸಿ' : 'Yes, Delete'}</span>
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* =============================================================== */}
      {/* FULL PHOTO PREVIEW MODAL */}
      {/* =============================================================== */}
      <AnimatePresence>
        {previewPhotoUrl && (
          <div 
            onClick={() => setPreviewPhotoUrl(null)}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-xs cursor-pointer"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.9 }}
              className="relative max-w-2xl max-h-[85vh] rounded-2xl overflow-hidden shadow-2xl bg-black"
              onClick={(e) => e.stopPropagation()}
            >
              <img
                src={previewPhotoUrl}
                alt="Enlarged Farm Memory Photo"
                referrerPolicy="no-referrer"
                className="max-h-[85vh] w-auto object-contain"
              />
              <button
                onClick={() => setPreviewPhotoUrl(null)}
                className="absolute top-3 right-3 p-2 rounded-full bg-black/60 text-white hover:bg-black/90 transition-all min-h-[44px] min-w-[44px] flex items-center justify-center cursor-pointer"
              >
                <XMarkIcon className="w-5 h-5" />
              </button>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};
