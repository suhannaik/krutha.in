import React, { useState, useEffect, useCallback, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { useModalAccessibility } from '../src/utils/useModalAccessibility';
import { 
  DocumentTextIcon, 
  PlusIcon, 
  CalendarIcon, 
  BuildingOfficeIcon, 
  TrashIcon, 
  PencilSquareIcon,
  XMarkIcon,
  CheckIcon,
  ExclamationTriangleIcon,
  CloudArrowUpIcon,
  ArrowPathIcon,
  SparklesIcon,
  ChevronDownIcon,
  ChevronUpIcon,
  BeakerIcon,
  InformationCircleIcon,
  ShieldCheckIcon
} from '@heroicons/react/24/outline';
import { SoilRecord, User, FarmerProfile, FarmProfile } from '../types';
import { fetchWithAuth } from '../lib/apiClient';
import type { SoilRecordInterpretationResult, ParameterInterpretation } from '../services/soilInterpretationService';

interface SoilIntelligenceProps {
  user: User | null;
  profile: FarmerProfile | null;
}

interface FormState {
  id?: string;
  farmId: string;
  testDate: string;
  soilType: string;
  ph: string;
  ec: string;
  ecUnit: string;
  organicCarbon: string;
  organicCarbonUnit: string;
  nitrogen: string;
  nitrogenUnit: string;
  phosphorus: string;
  phosphorusUnit: string;
  potassium: string;
  potassiumUnit: string;
  sulphur: string;
  sulphurUnit: string;
  zinc: string;
  zincUnit: string;
  iron: string;
  ironUnit: string;
  manganese: string;
  manganeseUnit: string;
  copper: string;
  copperUnit: string;
  boron: string;
  boronUnit: string;
  moisture: string;
  moistureUnit: string;
  laboratoryName: string;
  testReportReference: string;
  notes: string;
}

const defaultFormState = (farmId: string = ''): FormState => ({
  farmId,
  testDate: new Date().toISOString().split('T')[0],
  soilType: '',
  ph: '',
  ec: '',
  ecUnit: 'dS/m',
  organicCarbon: '',
  organicCarbonUnit: '%',
  nitrogen: '',
  nitrogenUnit: 'kg/ha',
  phosphorus: '',
  phosphorusUnit: 'kg/ha',
  potassium: '',
  potassiumUnit: 'kg/ha',
  sulphur: '',
  sulphurUnit: 'ppm',
  zinc: '',
  zincUnit: 'ppm',
  iron: '',
  ironUnit: 'ppm',
  manganese: '',
  manganeseUnit: 'ppm',
  copper: '',
  copperUnit: 'ppm',
  boron: '',
  boronUnit: 'ppm',
  moisture: '',
  moistureUnit: '%',
  laboratoryName: '',
  testReportReference: '',
  notes: ''
});

export const SoilIntelligence: React.FC<SoilIntelligenceProps> = ({ user, profile }) => {
  const isKannada = profile?.language === 'Kannada' || profile?.language === 'kn';
  const [records, setRecords] = useState<SoilRecord[]>([]);
  const [farmProfile, setFarmProfile] = useState<FarmProfile | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingRecordId, setEditingRecordId] = useState<string | null>(null);
  const [showMicronutrients, setShowMicronutrients] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [recordsSource, setRecordsSource] = useState<'server' | 'cache' | null>(null);

  const soilModalRef = useRef<HTMLDivElement | null>(null);

  useModalAccessibility({
    isOpen: isModalOpen,
    onClose: () => setIsModalOpen(false),
    modalRef: soilModalRef
  });

  // Phase 6B.3: Scientific Interpretation State (Read-Only)
  const [interpretations, setInterpretations] = useState<Record<string, SoilRecordInterpretationResult>>({});
  const [loadingInterp, setLoadingInterp] = useState<Record<string, boolean>>({});
  const [interpErrors, setInterpErrors] = useState<Record<string, string>>({});
  const [expandedInterp, setExpandedInterp] = useState<Record<string, boolean>>({});

  const handleToggleInterpretation = useCallback(async (id: string) => {
    setExpandedInterp(prev => {
      const willExpand = !prev[id];
      if (willExpand && !interpretations[id] && !loadingInterp[id]) {
        // Trigger fetch from authenticated interpretation endpoint
        (async () => {
          setLoadingInterp(lp => ({ ...lp, [id]: true }));
          setInterpErrors(ep => ({ ...ep, [id]: '' }));
          try {
            const res = await fetchWithAuth(`/api/soil/${id}/interpretation`);
            const data = await res.json();
            if (res.ok && data.success && data.interpretation) {
              setInterpretations(ip => ({ ...ip, [id]: data.interpretation }));
            } else {
              setInterpErrors(ep => ({
                ...ep,
                [id]: data.error || (isKannada ? 'ವಿಶ್ಲೇಷಣೆ ಪಡೆಯಲು ವಿಫಲವಾಗಿದೆ' : 'Failed to load interpretation')
              }));
            }
          } catch (e: any) {
            setInterpErrors(ep => ({
              ...ep,
              [id]: e.message || (isKannada ? 'ನೆಟ್‌ವರ್ಕ್ ದೋಷ' : 'Network error')
            }));
          } finally {
            setLoadingInterp(lp => ({ ...lp, [id]: false }));
          }
        })();
      }
      return { ...prev, [id]: willExpand };
    });
  }, [interpretations, loadingInterp, isKannada]);

  const [form, setForm] = useState<FormState>(defaultFormState());

  const localStorageKey = user?.id ? `krutha_soil_records_${user.id}` : null;

  // 1. Fetch Farm Profile to verify farm ownership
  const loadFarmProfile = useCallback(async () => {
    if (!user) return;
    try {
      const res = await fetchWithAuth('/api/farm-profile');
      if (res.ok) {
        const data = await res.json();
        if (data.farmProfile) {
          setFarmProfile(data.farmProfile);
          setForm(prev => ({ ...prev, farmId: data.farmProfile.id || user.id }));
        }
      }
    } catch (e) {
      console.warn('[SOIL UI] Farm profile check failed:', e);
    }
  }, [user]);

  // 2. Fetch Soil Records
  const loadRecords = useCallback(async () => {
    if (!user) {
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    setErrorMessage(null);

    // Read cache first for instant mobile rendering / offline support
    if (localStorageKey) {
      try {
        const cached = localStorage.getItem(localStorageKey);
        if (cached) {
          const parsed = JSON.parse(cached);
          if (Array.isArray(parsed) && parsed.length > 0) {
            setRecords(parsed);
            setRecordsSource('cache');
          }
        }
      } catch (e) {
        // ignore cache parse errors
      }
    }

    try {
      const res = await fetchWithAuth('/api/soil');
      if (res.ok) {
        const data = await res.json();
        if (data.success && Array.isArray(data.soilRecords)) {
          setRecords(data.soilRecords);
          setRecordsSource('server');
          if (localStorageKey) {
            localStorage.setItem(localStorageKey, JSON.stringify(data.soilRecords));
          }
        }
      } else if (res.status === 401) {
        setErrorMessage(isKannada ? 'ದಯವಿಟ್ಟು ಲಾಗಿನ್ ಆಗಿ' : 'Please sign in to view soil records');
      } else {
        const err = await res.json();
        setErrorMessage(err.error || 'Failed to load soil records');
      }
    } catch (e) {
      console.warn('[SOIL UI] Network request failed. Using offline cache:', e);
      setRecords(prev => {
        if (prev.length > 0) setRecordsSource('cache');
        return prev;
      });
    } finally {
      setIsLoading(false);
    }
  }, [user, localStorageKey, isKannada]);

  useEffect(() => {
    loadFarmProfile();
    loadRecords();
  }, [loadFarmProfile, loadRecords]);

  // Open modal for new record
  const handleOpenNew = () => {
    const defaultFarmId = farmProfile?.id || user?.id || '';
    setForm(defaultFormState(defaultFarmId));
    setEditingRecordId(null);
    setShowMicronutrients(false);
    setErrorMessage(null);
    setIsModalOpen(true);
  };

  // Open modal for editing existing record
  const handleOpenEdit = (rec: SoilRecord) => {
    setEditingRecordId(rec.id);
    setForm({
      id: rec.id,
      farmId: rec.farmId,
      testDate: rec.testDate,
      soilType: rec.soilType || '',
      ph: rec.ph !== null && rec.ph !== undefined ? String(rec.ph) : '',
      ec: rec.ec !== null && rec.ec !== undefined ? String(rec.ec) : '',
      ecUnit: rec.ecUnit || 'dS/m',
      organicCarbon: rec.organicCarbon !== null && rec.organicCarbon !== undefined ? String(rec.organicCarbon) : '',
      organicCarbonUnit: rec.organicCarbonUnit || '%',
      nitrogen: rec.nitrogen !== null && rec.nitrogen !== undefined ? String(rec.nitrogen) : '',
      nitrogenUnit: rec.nitrogenUnit || 'kg/ha',
      phosphorus: rec.phosphorus !== null && rec.phosphorus !== undefined ? String(rec.phosphorus) : '',
      phosphorusUnit: rec.phosphorusUnit || 'kg/ha',
      potassium: rec.potassium !== null && rec.potassium !== undefined ? String(rec.potassium) : '',
      potassiumUnit: rec.potassiumUnit || 'kg/ha',
      sulphur: rec.sulphur !== null && rec.sulphur !== undefined ? String(rec.sulphur) : '',
      sulphurUnit: rec.sulphurUnit || 'ppm',
      zinc: rec.zinc !== null && rec.zinc !== undefined ? String(rec.zinc) : '',
      zincUnit: rec.zincUnit || 'ppm',
      iron: rec.iron !== null && rec.iron !== undefined ? String(rec.iron) : '',
      ironUnit: rec.ironUnit || 'ppm',
      manganese: rec.manganese !== null && rec.manganese !== undefined ? String(rec.manganese) : '',
      manganeseUnit: rec.manganeseUnit || 'ppm',
      copper: rec.copper !== null && rec.copper !== undefined ? String(rec.copper) : '',
      copperUnit: rec.copperUnit || 'ppm',
      boron: rec.boron !== null && rec.boron !== undefined ? String(rec.boron) : '',
      boronUnit: rec.boronUnit || 'ppm',
      moisture: rec.moisture !== null && rec.moisture !== undefined ? String(rec.moisture) : '',
      moistureUnit: rec.moistureUnit || '%',
      laboratoryName: rec.laboratoryName || '',
      testReportReference: rec.testReportReference || '',
      notes: rec.notes || ''
    });

    const hasMicro = !!(rec.sulphur || rec.zinc || rec.iron || rec.manganese || rec.copper || rec.boron || rec.moisture);
    setShowMicronutrients(hasMicro);
    setErrorMessage(null);
    setIsModalOpen(true);
  };

  // Submit form (Create or Update)
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || isSubmitting) return;

    if (!form.testDate) {
      setErrorMessage(isKannada ? 'ಪರೀಕ್ಷಾ ದಿನಾಂಕ ಅಗತ್ಯವಿದೆ' : 'Test date is required');
      return;
    }

    const targetFarmId = form.farmId || farmProfile?.id || user.id;

    // Build payload without inventing defaults
    const payload: Record<string, any> = {
      farmId: targetFarmId,
      testDate: form.testDate,
      soilType: form.soilType.trim() || null,
      laboratoryName: form.laboratoryName.trim() || null,
      testReportReference: form.testReportReference.trim() || null,
      notes: form.notes.trim() || null
    };

    // Helper for optional numeric fields
    const addNumeric = (key: string, unitKey: string, valStr: string, unitStr: string) => {
      if (valStr.trim() !== '') {
        payload[key] = valStr.trim();
        payload[unitKey] = unitStr.trim() || null;
      } else {
        payload[key] = null;
        payload[unitKey] = null;
      }
    };

    addNumeric('ph', 'phUnit', form.ph, ''); // pH is unitless
    addNumeric('ec', 'ecUnit', form.ec, form.ecUnit);
    addNumeric('organicCarbon', 'organicCarbonUnit', form.organicCarbon, form.organicCarbonUnit);
    addNumeric('nitrogen', 'nitrogenUnit', form.nitrogen, form.nitrogenUnit);
    addNumeric('phosphorus', 'phosphorusUnit', form.phosphorus, form.phosphorusUnit);
    addNumeric('potassium', 'potassiumUnit', form.potassium, form.potassiumUnit);
    addNumeric('sulphur', 'sulphurUnit', form.sulphur, form.sulphurUnit);
    addNumeric('zinc', 'zincUnit', form.zinc, form.zincUnit);
    addNumeric('iron', 'ironUnit', form.iron, form.ironUnit);
    addNumeric('manganese', 'manganeseUnit', form.manganese, form.manganeseUnit);
    addNumeric('copper', 'copperUnit', form.copper, form.copperUnit);
    addNumeric('boron', 'boronUnit', form.boron, form.boronUnit);
    addNumeric('moisture', 'moistureUnit', form.moisture, form.moistureUnit);

    setIsSubmitting(true);
    setErrorMessage(null);

    try {
      const url = editingRecordId ? `/api/soil/${editingRecordId}` : '/api/soil';
      const method = editingRecordId ? 'PUT' : 'POST';

      const res = await fetchWithAuth(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      const data = await res.json();

      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Failed to save soil test');
      }

      setSuccessMessage(
        isKannada
          ? editingRecordId ? 'ಮಣ್ಣು ಪರೀಕ್ಷೆ ಯಶಸ್ವಿಯಾಗಿ ನವೀಕರಿಸಲಾಗಿದೆ' : 'ಮಣ್ಣು ಪರೀಕ್ಷೆ ಯಶಸ್ವಿಯಾಗಿ ಸೇರಿಸಲಾಗಿದೆ'
          : editingRecordId ? 'Soil record updated successfully' : 'Soil record added successfully'
      );
      setTimeout(() => setSuccessMessage(null), 3500);

      if (editingRecordId) {
        setInterpretations(prev => {
          const next = { ...prev };
          delete next[editingRecordId];
          return next;
        });
      }

      setIsModalOpen(false);
      await loadRecords();
    } catch (err: any) {
      console.error('[SOIL SUBMIT ERROR]:', err);
      // Offline fallback creation
      if (!navigator.onLine) {
        const offlineRecord: SoilRecord = {
          id: editingRecordId || `offline_${Date.now()}`,
          userId: user.id,
          farmId: targetFarmId,
          testDate: form.testDate,
          soilType: form.soilType.trim() || null,
          ph: form.ph ? Number(form.ph) : null,
          ec: form.ec ? Number(form.ec) : null,
          ecUnit: form.ecUnit || null,
          organicCarbon: form.organicCarbon ? Number(form.organicCarbon) : null,
          organicCarbonUnit: form.organicCarbonUnit || null,
          nitrogen: form.nitrogen ? Number(form.nitrogen) : null,
          nitrogenUnit: form.nitrogenUnit || null,
          phosphorus: form.phosphorus ? Number(form.phosphorus) : null,
          phosphorusUnit: form.phosphorusUnit || null,
          potassium: form.potassium ? Number(form.potassium) : null,
          potassiumUnit: form.potassiumUnit || null,
          sulphur: form.sulphur ? Number(form.sulphur) : null,
          sulphurUnit: form.sulphurUnit || null,
          zinc: form.zinc ? Number(form.zinc) : null,
          zincUnit: form.zincUnit || null,
          iron: form.iron ? Number(form.iron) : null,
          ironUnit: form.ironUnit || null,
          manganese: form.manganese ? Number(form.manganese) : null,
          manganeseUnit: form.manganeseUnit || null,
          copper: form.copper ? Number(form.copper) : null,
          copperUnit: form.copperUnit || null,
          boron: form.boron ? Number(form.boron) : null,
          boronUnit: form.boronUnit || null,
          moisture: form.moisture ? Number(form.moisture) : null,
          moistureUnit: form.moistureUnit || null,
          laboratoryName: form.laboratoryName.trim() || null,
          testReportReference: form.testReportReference.trim() || null,
          notes: form.notes.trim() || null,
          isOffline: true,
          status: 'local_only',
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString()
        };

        const updated = editingRecordId
          ? records.map(r => r.id === editingRecordId ? offlineRecord : r)
          : [offlineRecord, ...records];

        setRecords(updated);
        if (localStorageKey) {
          localStorage.setItem(localStorageKey, JSON.stringify(updated));
        }
        setIsModalOpen(false);
        setSuccessMessage(isKannada ? 'ಆಫ್‌ಲೈನ್‌ನಲ್ಲಿ ಉಳಿಸಲಾಗಿದೆ (ಸಿಂಕ್ ಆಗಿಲ್ಲ)' : 'Saved offline (unsynced)');
      } else {
        setErrorMessage(err.message || 'Error saving soil record');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  // Delete record
  const handleDelete = async (id: string) => {
    if (!id || deletingId) return;

    if (!window.confirm(isKannada ? 'ಈ ಮಣ್ಣು ಪರೀಕ್ಷೆ ದಾಖಲೆಯನ್ನು ಅಳಿಸಲು ಖಚಿತವೇ?' : 'Are you sure you want to delete this soil record?')) {
      return;
    }

    setDeletingId(id);
    try {
      const res = await fetchWithAuth(`/api/soil/${id}`, { method: 'DELETE' });
      const data = await res.json();

      if (res.ok && data.success) {
        const filtered = records.filter(r => r.id !== id);
        setRecords(filtered);
        if (localStorageKey) {
          localStorage.setItem(localStorageKey, JSON.stringify(filtered));
        }
        setInterpretations(prev => {
          const next = { ...prev };
          delete next[id];
          return next;
        });
        setExpandedInterp(prev => {
          const next = { ...prev };
          delete next[id];
          return next;
        });
        setSuccessMessage(isKannada ? 'ದಾಖಲೆ ಅಳಿಸಲಾಗಿದೆ' : 'Record deleted');
        setTimeout(() => setSuccessMessage(null), 3000);
      } else {
        setErrorMessage(data.error || (isKannada ? 'ದಾಖಲೆಯನ್ನು ಅಳಿಸಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ.' : 'Failed to delete record'));
      }
    } catch (e: any) {
      setErrorMessage(isKannada ? 'ನೆಟ್‌ವರ್ಕ್ ದೋಷ. ದಾಖಲೆಯನ್ನು ಅಳಿಸಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ.' : 'Network error deleting record');
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="h-full overflow-y-auto bg-[#F8F9F5] dark:bg-stone-950 p-3 sm:p-6 pb-28 sm:pb-16 max-w-4xl mx-auto w-full space-y-5" id="soil-intelligence-container">
      {/* Header Banner */}
      <div className="bg-white dark:bg-stone-900 p-5 sm:p-6 rounded-3xl border border-stone-200 dark:border-stone-800 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-[10px] font-black uppercase tracking-widest text-emerald-800 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950 px-2.5 py-1 rounded-full border border-emerald-200 dark:border-emerald-800">
              {isKannada ? 'ಮಣ್ಣು ಪರೀಕ್ಷಾ ಡೇಟಾ' : 'Verified Soil Test Data'}
            </span>
            {recordsSource === 'cache' && (
              <span id="badge-soil-records-cached" className="flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-100 dark:bg-amber-950/70 text-amber-800 dark:text-amber-300 border border-amber-300 dark:border-amber-800">
                <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse" />
                <span>{isKannada ? 'ಸ್ಥಳೀಯ ಸಂಗ್ರಹ' : 'Offline Cache'}</span>
              </span>
            )}
            <span className="text-[10px] font-bold text-stone-500 dark:text-stone-400">
              Phase 6A Foundation
            </span>
          </div>
          <h1 className="text-xl sm:text-2xl font-black text-stone-900 dark:text-white mt-2">
            {isKannada ? 'ಮಣ್ಣು ಪರೀಕ್ಷೆ ಮತ್ತು ರೋಗನಿದಾನ' : 'Soil Tests & Diagnostics'}
          </h1>
          <p className="text-xs text-stone-600 dark:text-stone-400 mt-1">
            {farmProfile ? (
              <span>
                {isKannada ? 'ಕೃಷಿ ತೋಟ:' : 'Farm:'} <strong className="text-stone-900 dark:text-stone-200">{farmProfile.crop}</strong> ({farmProfile.village}, {farmProfile.district})
              </span>
            ) : (
              <span>{isKannada ? 'ಕೃಷಿ ವಿವರ ಪರಿಶೀಲಿಸಲಾಗುತ್ತಿದೆ...' : 'Recording genuine lab test measurements'}</span>
            )}
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            onClick={handleOpenNew}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-emerald-700 hover:bg-emerald-800 text-white rounded-2xl font-bold text-xs shadow-sm transition-all active:scale-95 cursor-pointer"
            id="btn-add-soil-test"
          >
            <PlusIcon className="w-4 h-4" />
            <span>{isKannada ? 'ಪರೀಕ್ಷೆ ಸೇರಿಸಿ' : 'Add Soil Test'}</span>
          </button>
        </div>
      </div>

      {/* Notifications / Alerts */}
      {errorMessage && (
        <div className="p-3.5 bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800 rounded-2xl text-xs font-semibold text-red-800 dark:text-red-300 flex items-center gap-2">
          <ExclamationTriangleIcon className="w-4 h-4 shrink-0" />
          <span>{errorMessage}</span>
        </div>
      )}

      {successMessage && (
        <div className="p-3.5 bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 rounded-2xl text-xs font-semibold text-emerald-800 dark:text-emerald-300 flex items-center gap-2">
          <CheckIcon className="w-4 h-4 shrink-0" />
          <span>{successMessage}</span>
        </div>
      )}

      {/* Records List / Empty State */}
      {isLoading ? (
        <div className="text-center py-16 bg-white dark:bg-stone-900 rounded-3xl border border-stone-200 dark:border-stone-800">
          <ArrowPathIcon className="w-8 h-8 mx-auto text-stone-400 animate-spin" />
          <p className="text-xs font-bold text-stone-500 dark:text-stone-400 mt-3">
            {isKannada ? 'ಮಣ್ಣಿನ ಡೇಟಾ ಲೋಡ್ ಆಗುತ್ತಿದೆ...' : 'Loading verified soil records...'}
          </p>
        </div>
      ) : records.length === 0 ? (
        <div className="text-center py-14 px-4 bg-white dark:bg-stone-900 rounded-3xl border border-stone-200 dark:border-stone-800 space-y-4">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-stone-100 dark:bg-stone-800 flex items-center justify-center text-stone-400">
            <DocumentTextIcon className="w-7 h-7" />
          </div>
          <div>
            <h3 className="text-base font-bold text-stone-800 dark:text-stone-200" id="soil-empty-state-title">
              {isKannada ? 'ಮಣ್ಣು ಪರೀಕ್ಷಾ ವರದಿ ಲಭ್ಯವಿಲ್ಲ' : 'No soil test available'}
            </h3>
            <p className="text-xs text-stone-500 dark:text-stone-400 mt-1 max-w-md mx-auto">
              {isKannada 
                ? 'ನಿಮ್ಮ ಕೃಷಿ ತೋಟದ ಅಧಿಕೃತ ಮಣ್ಣು ಪರೀಕ್ಷಾ ವರದಿಯನ್ನು ದಾಖಲಿಸಲು ಮೇಲೆ ನೀಡಿರುವ "ಪರೀಕ್ಷೆ ಸೇರಿಸಿ" ಬಟನ್ ಒತ್ತಿ.'
                : 'No laboratory soil test recorded for this farm yet. Enter your soil health report values directly without synthetic defaults.'}
            </p>
          </div>
          <button
            onClick={handleOpenNew}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-emerald-700 hover:bg-emerald-800 text-white rounded-2xl font-bold text-xs shadow-sm transition-all cursor-pointer"
            id="btn-add-soil-empty-state"
          >
            <PlusIcon className="w-4 h-4" />
            <span>{isKannada ? 'ಮೊದಲ ಪರೀಕ್ಷೆ ಸೇರಿಸಿ' : 'Record First Soil Test'}</span>
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {records.map((rec) => {
            // Count available parameters
            const availableParams: Array<{ label: string; value: number; unit?: string | null }> = [];
            if (rec.ph !== null && rec.ph !== undefined) availableParams.push({ label: 'pH', value: rec.ph, unit: 'unitless' });
            if (rec.ec !== null && rec.ec !== undefined) availableParams.push({ label: 'EC', value: rec.ec, unit: rec.ecUnit || 'dS/m' });
            if (rec.organicCarbon !== null && rec.organicCarbon !== undefined) availableParams.push({ label: 'Organic Carbon', value: rec.organicCarbon, unit: rec.organicCarbonUnit || '%' });
            if (rec.nitrogen !== null && rec.nitrogen !== undefined) availableParams.push({ label: 'Nitrogen (N)', value: rec.nitrogen, unit: rec.nitrogenUnit || 'kg/ha' });
            if (rec.phosphorus !== null && rec.phosphorus !== undefined) availableParams.push({ label: 'Phosphorus (P)', value: rec.phosphorus, unit: rec.phosphorusUnit || 'kg/ha' });
            if (rec.potassium !== null && rec.potassium !== undefined) availableParams.push({ label: 'Potassium (K)', value: rec.potassium, unit: rec.potassiumUnit || 'kg/ha' });
            if (rec.sulphur !== null && rec.sulphur !== undefined) availableParams.push({ label: 'Sulphur (S)', value: rec.sulphur, unit: rec.sulphurUnit || 'ppm' });
            if (rec.zinc !== null && rec.zinc !== undefined) availableParams.push({ label: 'Zinc (Zn)', value: rec.zinc, unit: rec.zincUnit || 'ppm' });
            if (rec.iron !== null && rec.iron !== undefined) availableParams.push({ label: 'Iron (Fe)', value: rec.iron, unit: rec.ironUnit || 'ppm' });
            if (rec.manganese !== null && rec.manganese !== undefined) availableParams.push({ label: 'Manganese (Mn)', value: rec.manganese, unit: rec.manganeseUnit || 'ppm' });
            if (rec.copper !== null && rec.copper !== undefined) availableParams.push({ label: 'Copper (Cu)', value: rec.copper, unit: rec.copperUnit || 'ppm' });
            if (rec.boron !== null && rec.boron !== undefined) availableParams.push({ label: 'Boron (B)', value: rec.boron, unit: rec.boronUnit || 'ppm' });
            if (rec.moisture !== null && rec.moisture !== undefined) availableParams.push({ label: 'Moisture', value: rec.moisture, unit: rec.moistureUnit || '%' });

            return (
              <div 
                key={rec.id}
                className="bg-white dark:bg-stone-900 p-5 rounded-3xl border border-stone-200 dark:border-stone-800 shadow-sm space-y-4"
                id={`soil-record-${rec.id}`}
              >
                {/* Header info */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-stone-100 dark:border-stone-800">
                  <div className="flex items-center gap-3">
                    <div className="p-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/80 text-emerald-700 dark:text-emerald-400">
                      <CalendarIcon className="w-5 h-5" />
                    </div>
                    <div>
                      <span className="text-[10px] font-black uppercase tracking-wider text-stone-400 block">
                        {isKannada ? 'ಪರೀಕ್ಷಾ ದಿನಾಂಕ' : 'Test Date'}
                      </span>
                      <h4 className="text-base font-black text-stone-900 dark:text-white">
                        {rec.testDate}
                      </h4>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 self-end sm:self-auto">
                    {rec.status === 'local_only' && (
                      <span className="text-[9px] font-bold px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 border border-amber-200">
                        {isKannada ? 'ಸಿಂಕ್ ಆಗಿಲ್ಲ' : 'Unsynced Local'}
                      </span>
                    )}
                    <button
                      onClick={() => handleOpenEdit(rec)}
                      className="p-2 rounded-xl text-stone-400 hover:text-stone-700 dark:hover:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-800 transition-all cursor-pointer"
                      title="Edit test"
                    >
                      <PencilSquareIcon className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => handleDelete(rec.id)}
                      disabled={deletingId === rec.id || !!deletingId}
                      className={`p-2 rounded-xl text-stone-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 transition-all ${
                        deletingId ? 'opacity-40 cursor-not-allowed' : 'cursor-pointer'
                      }`}
                      title="Delete test"
                    >
                      <TrashIcon className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* Metadata tags */}
                <div className="flex flex-wrap gap-2 text-xs">
                  {rec.soilType && (
                    <span className="px-2.5 py-1 rounded-xl bg-stone-100 dark:bg-stone-800 text-stone-700 dark:text-stone-300 font-semibold">
                      {isKannada ? 'ಮಣ್ಣಿನ ವಿಧ:' : 'Soil Type:'} <strong>{rec.soilType}</strong>
                    </span>
                  )}
                  {rec.laboratoryName && (
                    <span className="px-2.5 py-1 rounded-xl bg-stone-100 dark:bg-stone-800 text-stone-700 dark:text-stone-300 font-semibold">
                      {isKannada ? 'ಪ್ರಯೋಗಾಲಯ:' : 'Lab:'} <strong>{rec.laboratoryName}</strong>
                    </span>
                  )}
                  {rec.testReportReference && (
                    <span className="px-2.5 py-1 rounded-xl bg-stone-100 dark:bg-stone-800 text-stone-700 dark:text-stone-300 font-semibold">
                      {isKannada ? 'ವರದಿ ಸಂಖ್ಯೆ:' : 'Ref:'} <strong>{rec.testReportReference}</strong>
                    </span>
                  )}
                </div>

                {/* Parameters Grid */}
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5 pt-1">
                  {availableParams.map((p, idx) => (
                    <div 
                      key={idx}
                      className="p-3 bg-stone-50 dark:bg-stone-800/60 rounded-2xl border border-stone-100 dark:border-stone-800"
                    >
                      <span className="text-[10px] font-bold text-stone-400 uppercase tracking-wider block">
                        {p.label}
                      </span>
                      <div className="flex items-baseline gap-1.5 mt-0.5">
                        <span className="text-base sm:text-lg font-black text-stone-900 dark:text-white">
                          {p.value}
                        </span>
                        {p.unit && p.unit !== 'unitless' && (
                          <span className="text-[10px] font-bold text-stone-500 dark:text-stone-400">
                            {p.unit}
                          </span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>

                {/* Notes if provided */}
                {rec.notes && (
                  <div className="pt-2 text-xs text-stone-600 dark:text-stone-300 bg-stone-50 dark:bg-stone-800/40 p-3 rounded-2xl">
                    <span className="font-bold text-stone-400 text-[10px] uppercase tracking-wider block mb-0.5">
                      {isKannada ? 'ಟಿಪ್ಪಣಿಗಳು' : 'Laboratory Notes'}
                    </span>
                    {rec.notes}
                  </div>
                )}

                {/* Phase 6B.3: Scientific Agronomic Interpretation Presentation (Read-Only) */}
                <div className="pt-3 border-t border-stone-100 dark:border-stone-800" id={`soil-interpretation-wrapper-${rec.id}`}>
                  <button
                    type="button"
                    onClick={() => handleToggleInterpretation(rec.id)}
                    className="w-full flex items-center justify-between p-3.5 bg-emerald-50/80 dark:bg-emerald-950/40 hover:bg-emerald-100/80 dark:hover:bg-emerald-900/50 rounded-2xl border border-emerald-200/80 dark:border-emerald-800/80 text-emerald-900 dark:text-emerald-200 font-bold text-xs transition-colors cursor-pointer min-h-[44px]"
                    id={`btn-toggle-interpretation-${rec.id}`}
                  >
                    <div className="flex items-center gap-2.5">
                      <BeakerIcon className="w-5 h-5 text-emerald-700 dark:text-emerald-400 shrink-0" />
                      <div className="text-left">
                        <span className="block font-black text-xs sm:text-sm text-emerald-900 dark:text-emerald-100">
                          {isKannada ? 'ವೈಜ್ಞಾನಿಕ ವಿಶ್ಲೇಷಣೆ (ICAR / SHC)' : 'Scientific Agronomic Interpretation'}
                        </span>
                        <span className="block text-[10px] text-emerald-700 dark:text-emerald-400 font-normal">
                          {isKannada ? 'ಅಧಿಕೃತ ಕೃಷಿ ಸಂಶೋಧನಾ ಮಾನದಂಡಗಳು' : 'Deterministic ICAR / Soil Health Card Standards'}
                        </span>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 text-xs text-emerald-800 dark:text-emerald-300 font-bold shrink-0">
                      <span>{expandedInterp[rec.id] ? (isKannada ? 'ಮರೆಮಾಡಿ' : 'Hide') : (isKannada ? 'ವಿಶ್ಲೇಷಣೆ ವೀಕ್ಷಿಸಿ' : 'View Interpretation')}</span>
                      {expandedInterp[rec.id] ? <ChevronUpIcon className="w-4 h-4" /> : <ChevronDownIcon className="w-4 h-4" />}
                    </div>
                  </button>

                  {/* Expandable Interpretation Details */}
                  {expandedInterp[rec.id] && (
                    <div className="mt-3 space-y-3" id={`soil-interpretation-content-${rec.id}`}>
                      {loadingInterp[rec.id] && (
                        <div className="py-8 text-center bg-stone-50 dark:bg-stone-800/40 rounded-2xl border border-stone-100 dark:border-stone-800">
                          <ArrowPathIcon className="w-6 h-6 mx-auto text-emerald-600 animate-spin" />
                          <p className="text-xs font-bold text-stone-600 dark:text-stone-300 mt-2">
                            {isKannada ? 'ವೈಜ್ಞಾನಿಕ ಎಂಜಿನ್‌ನಿಂದ ವಿಶ್ಲೇಷಣೆ ಪಡೆಯಲಾಗುತ್ತಿದೆ...' : 'Loading verified scientific interpretation...'}
                          </p>
                        </div>
                      )}

                      {interpErrors[rec.id] && (
                        <div className="p-3.5 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 rounded-2xl text-xs font-semibold text-red-800 dark:text-red-300 flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <ExclamationTriangleIcon className="w-4 h-4 shrink-0" />
                            <span>{interpErrors[rec.id]}</span>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              handleToggleInterpretation(rec.id);
                              setTimeout(() => handleToggleInterpretation(rec.id), 50);
                            }}
                            className="px-3 py-1.5 bg-red-100 hover:bg-red-200 dark:bg-red-900/60 dark:hover:bg-red-900 rounded-xl text-red-900 dark:text-red-100 font-bold min-h-[44px] cursor-pointer text-xs shrink-0"
                          >
                            {isKannada ? 'ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ' : 'Retry'}
                          </button>
                        </div>
                      )}

                      {interpretations[rec.id] && (
                        <div className="space-y-3">
                          {/* Top Summary Banner */}
                          <div className="p-4 bg-stone-50 dark:bg-stone-800/50 rounded-2xl border border-stone-200/80 dark:border-stone-800 text-xs space-y-2.5">
                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                              <div className="flex items-center gap-2">
                                <ShieldCheckIcon className="w-4 h-4 text-emerald-700 dark:text-emerald-400 shrink-0" />
                                <span className="font-extrabold text-stone-900 dark:text-stone-100">
                                  {isKannada ? 'ಕೃಷಿ ವಿಜ್ಞಾನ ಪ್ರಯೋಗಾಲಯ ಮೌಲ್ಯಮಾಪನ' : 'Authoritative Agronomic Evaluation'}
                                </span>
                              </div>
                              <span className="text-[10px] font-mono text-stone-500 dark:text-stone-400">
                                {isKannada ? 'ಮೌಲ್ಯಮಾಪನ ಸಮಯ:' : 'Evaluated:'} {new Date(interpretations[rec.id].evaluatedAt).toLocaleString()}
                              </span>
                            </div>

                            {/* Summary Parameter Counts (Strictly non-composite, zero health score) */}
                            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1 border-t border-stone-200/60 dark:border-stone-700/60 text-center">
                              <div className="p-2 rounded-xl bg-white dark:bg-stone-900 border border-stone-100 dark:border-stone-800">
                                <span className="text-[10px] font-bold text-stone-500 dark:text-stone-400 block">
                                  {isKannada ? 'ಮಾನ್ಯ ವಿಶ್ಲೇಷಣೆ' : 'Valid Classifications'}
                                </span>
                                <span className="text-sm font-black text-emerald-700 dark:text-emerald-400">
                                  {interpretations[rec.id].summary.validInterpretations} / {interpretations[rec.id].summary.totalEvaluated}
                                </span>
                              </div>
                              <div className="p-2 rounded-xl bg-white dark:bg-stone-900 border border-stone-100 dark:border-stone-800">
                                <span className="text-[10px] font-bold text-stone-500 dark:text-stone-400 block">
                                  {isKannada ? 'ಹೆಚ್ಚುವರಿ ಸಂದರ್ಭ ಅಗತ್ಯ' : 'Context Required'}
                                </span>
                                <span className="text-sm font-black text-sky-700 dark:text-sky-400">
                                  {interpretations[rec.id].summary.contextRequiredParameters}
                                </span>
                              </div>
                              <div className="p-2 rounded-xl bg-white dark:bg-stone-900 border border-stone-100 dark:border-stone-800">
                                <span className="text-[10px] font-bold text-stone-500 dark:text-stone-400 block">
                                  {isKannada ? 'ಪರೀಕ್ಷಿಸದ ಅಂಶಗಳು' : 'Not Tested'}
                                </span>
                                <span className="text-sm font-black text-stone-600 dark:text-stone-300">
                                  {interpretations[rec.id].summary.missingParameters}
                                </span>
                              </div>
                              <div className="p-2 rounded-xl bg-white dark:bg-stone-900 border border-stone-100 dark:border-stone-800">
                                <span className="text-[10px] font-bold text-stone-500 dark:text-stone-400 block">
                                  {isKannada ? 'ಹಿಂಪಡೆದ ವಿಶ್ಲೇಷಣೆ' : 'Withheld / Unsupported'}
                                </span>
                                <span className="text-sm font-black text-amber-700 dark:text-amber-400">
                                  {interpretations[rec.id].summary.withheldParameters}
                                </span>
                              </div>
                            </div>
                          </div>

                          {/* Parameter Cards List */}
                          <div className="space-y-2.5">
                            {Object.entries(interpretations[rec.id].parameters).map(([paramKey, p]) => {
                              const isMissing = p.safetyState === 'MISSING_VALUE';
                              const isValid = p.safetyState === 'VALID_INTERPRETATION';
                              const isContextRequired = p.safetyState === 'CONTEXT_REQUIRED';
                              const isUnknownUnit = p.safetyState === 'UNKNOWN_UNIT';
                              const isUnsupportedMethod = p.safetyState === 'UNSUPPORTED_METHOD';
                              const isOutOfRange = p.safetyState === 'OUT_OF_SUPPORTED_RANGE';
                              const isInsufficient = p.safetyState === 'INSUFFICIENT_EVIDENCE';

                              return (
                                <div
                                  key={paramKey}
                                  className={`p-3.5 rounded-2xl border transition-all ${
                                    isMissing 
                                      ? 'bg-stone-50/50 dark:bg-stone-900/40 border-stone-200/60 dark:border-stone-800/60 opacity-80'
                                      : isValid 
                                        ? 'bg-white dark:bg-stone-900 border-stone-200 dark:border-stone-800 shadow-xs'
                                        : 'bg-amber-50/40 dark:bg-amber-950/20 border-amber-200/60 dark:border-amber-900/40'
                                  }`}
                                  id={`interpretation-param-${rec.id}-${paramKey}`}
                                >
                                  {/* Title & Raw Value Row */}
                                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 pb-2 border-b border-stone-100 dark:border-stone-800/80">
                                    <div className="flex items-center gap-2">
                                      <span className="font-black text-xs sm:text-sm text-stone-900 dark:text-white">
                                        {p.displayName[isKannada ? 'kn' : 'en']}
                                      </span>
                                    </div>

                                    {/* Raw value display */}
                                    <div className="flex items-baseline gap-1.5 self-start sm:self-auto text-xs">
                                      <span className="text-[10px] font-bold text-stone-400 uppercase">
                                        {isKannada ? 'ದಾಖಲಿತ ಮೌಲ್ಯ:' : 'Recorded Value:'}
                                      </span>
                                      <span className="font-black text-stone-900 dark:text-stone-100">
                                        {p.rawValue !== null ? p.rawValue : (isKannada ? 'ಲಭ್ಯವಿಲ್ಲ' : 'N/A')}
                                      </span>
                                      {p.unit && p.unit !== 'unitless' && (
                                        <span className="text-[10px] font-semibold text-stone-500 dark:text-stone-400">
                                          {p.unit}
                                        </span>
                                      )}
                                    </div>
                                  </div>

                                  {/* Safety State & Classification Status Pill */}
                                  <div className="flex flex-wrap items-center gap-2 pt-2">
                                    {isValid && (
                                      <>
                                        <span className="px-2.5 py-1 rounded-xl bg-emerald-50 dark:bg-emerald-950/70 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300 font-black text-xs">
                                          {p.localizedStatus[isKannada ? 'kn' : 'en']}
                                        </span>
                                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-lg bg-stone-100 dark:bg-stone-800 text-stone-600 dark:text-stone-300">
                                          {isKannada ? 'ವಿಶ್ವಾಸಾರ್ಹತೆ:' : 'Confidence:'} {p.confidence}
                                        </span>
                                      </>
                                    )}

                                    {isMissing && (
                                      <span className="px-2.5 py-1 rounded-xl bg-stone-100 dark:bg-stone-800 text-stone-600 dark:text-stone-400 font-bold text-xs border border-stone-200 dark:border-stone-700">
                                        {isKannada ? 'ಮಾಹಿತಿ ಲಭ್ಯವಿಲ್ಲ' : 'Not available'}
                                      </span>
                                    )}

                                    {isUnknownUnit && (
                                      <span className="px-2.5 py-1 rounded-xl bg-amber-50 dark:bg-amber-950/60 border border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-300 font-bold text-xs">
                                        {isKannada ? 'ವಿಶ್ಲೇಷಣೆ ಅಸಾಧ್ಯ — ಮಾಪನ ಅಗತ್ಯ' : 'Interpretation unavailable — unit required'}
                                      </span>
                                    )}

                                    {isUnsupportedMethod && (
                                      <span className="px-2.5 py-1 rounded-xl bg-amber-50 dark:bg-amber-950/60 border border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-300 font-bold text-xs">
                                        {isKannada ? 'ವಿಶ್ಲೇಷಣೆ ಅಸಾಧ್ಯ — ಅಸಮರ್ಥಿತ ಪರೀಕ್ಷಾ ವಿಧಾನ' : 'Interpretation unavailable — analytical method unsupported'}
                                      </span>
                                    )}

                                    {isOutOfRange && (
                                      <span className="px-2.5 py-1 rounded-xl bg-amber-50 dark:bg-amber-950/60 border border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-300 font-bold text-xs">
                                        {isKannada ? 'ಬೆಂಬಲಿತ ಮಿತಿಯನ್ನು ಮೀರಿದೆ' : 'Out of supported range'}
                                      </span>
                                    )}

                                    {isContextRequired && (
                                      <span className="px-2.5 py-1 rounded-xl bg-sky-50 dark:bg-sky-950/60 border border-sky-200 dark:border-sky-800 text-sky-800 dark:text-sky-300 font-bold text-xs">
                                        {isKannada ? 'ಹೆಚ್ಚುವರಿ ಮಾಹಿತಿ ಅಗತ್ಯವಿದೆ' : 'Additional context required'}
                                      </span>
                                    )}

                                    {isInsufficient && (
                                      <span className="px-2.5 py-1 rounded-xl bg-stone-100 dark:bg-stone-800 text-stone-700 dark:text-stone-300 font-bold text-xs border border-stone-200 dark:border-stone-700">
                                        {isKannada ? 'ಸಾಕ್ಷ್ಯಾಧಾರದ ಕೊರತೆ' : 'Insufficient scientific evidence'}
                                      </span>
                                    )}
                                  </div>

                                  {/* Scientific Explanation (Deterministic from engine) */}
                                  <p className="text-xs text-stone-700 dark:text-stone-300 mt-2 leading-relaxed">
                                    {p.scientificExplanation[isKannada ? 'kn' : 'en']}
                                  </p>

                                  {/* Evidence Reference Source */}
                                  {p.evidenceSource && (
                                    <div className="flex items-center gap-1.5 mt-2 text-[10px] text-stone-500 dark:text-stone-400 font-mono bg-stone-100/70 dark:bg-stone-800/60 px-2 py-1 rounded-lg border border-stone-200/50 dark:border-stone-700/50">
                                      <ShieldCheckIcon className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                                      <span>{p.evidenceSource}</span>
                                    </div>
                                  )}

                                  {/* Safety Limitations */}
                                  {p.limitations && p.limitations.length > 0 && (
                                    <div className="mt-2 pt-1.5 border-t border-stone-100 dark:border-stone-800">
                                      <span className="text-[10px] font-bold uppercase tracking-wider text-stone-400 block mb-1">
                                        {isKannada ? 'ವೈಜ್ಞಾನಿಕ ಮಿತಿಗಳು:' : 'Scientific Limitations:'}
                                      </span>
                                      <ul className="text-[11px] text-stone-600 dark:text-stone-400 space-y-0.5 list-disc list-inside">
                                        {p.limitations.map((lim, limIdx) => (
                                          <li key={limIdx}>{lim}</li>
                                        ))}
                                      </ul>
                                    </div>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Modal / Add & Edit Form */}
      <AnimatePresence>
        {isModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/60 backdrop-blur-sm overflow-y-auto">
            <motion.div
              ref={soilModalRef}
              role="dialog"
              aria-modal="true"
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-white dark:bg-stone-900 w-full max-w-2xl rounded-3xl border border-stone-200 dark:border-stone-800 shadow-2xl p-5 sm:p-7 max-h-[92vh] overflow-y-auto"
              id="soil-record-modal"
            >
              <div className="flex items-center justify-between pb-4 border-b border-stone-100 dark:border-stone-800">
                <div>
                  <h3 className="text-lg font-black text-stone-900 dark:text-white">
                    {editingRecordId 
                      ? (isKannada ? 'ಮಣ್ಣು ಪರೀಕ್ಷೆ ತಿದ್ದುಪಡಿ' : 'Edit Soil Record') 
                      : (isKannada ? 'ಹೊಸ ಮಣ್ಣು ಪರೀಕ್ಷೆ ದಾಖಲಿಸಿ' : 'Record New Soil Test')}
                  </h3>
                  <p className="text-xs text-stone-500 dark:text-stone-400 mt-0.5">
                    {isKannada 
                      ? 'ವರದಿಯಲ್ಲಿರುವ ನಿಜವಾದ ಮೌಲ್ಯಗಳನ್ನು ಮಾತ್ರ ನಮೂದಿಸಿ. ಅಜ್ಞಾತ ಕ್ಷೇತ್ರಗಳನ್ನು ಖಾಲಿ ಬಿಡಿ.'
                      : 'Enter only available laboratory values. Missing nutrients will remain missing.'}
                  </p>
                </div>
                <button
                  onClick={() => setIsModalOpen(false)}
                  className="p-2 text-stone-400 hover:text-stone-700 dark:hover:text-stone-200 rounded-xl hover:bg-stone-100 dark:hover:bg-stone-800 transition-all cursor-pointer"
                >
                  <XMarkIcon className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleSubmit} className="space-y-5 mt-4">
                {/* 1. Date & Soil Type */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="text-[11px] font-black uppercase tracking-wider text-stone-600 dark:text-stone-300 block mb-1">
                      {isKannada ? 'ಪರೀಕ್ಷಾ ದಿನಾಂಕ *' : 'Test Date *'}
                    </label>
                    <input
                      type="date"
                      required
                      value={form.testDate}
                      onChange={e => setForm({ ...form, testDate: e.target.value })}
                      className="w-full px-3.5 py-2.5 bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-2xl text-xs font-semibold text-stone-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-600"
                    />
                  </div>

                  <div>
                    <label className="text-[11px] font-black uppercase tracking-wider text-stone-600 dark:text-stone-300 block mb-1">
                      {isKannada ? 'ಮಣ್ಣಿನ ವಿಧ' : 'Soil Type'}
                    </label>
                    <input
                      type="text"
                      placeholder={isKannada ? 'ಉದಾ: ಕೆಂಪು ಮರಳು ಮಣ್ಣು / Laterite' : 'e.g. Red Sandy Loam, Laterite'}
                      value={form.soilType}
                      onChange={e => setForm({ ...form, soilType: e.target.value })}
                      className="w-full px-3.5 py-2.5 bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-2xl text-xs font-semibold text-stone-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-600"
                    />
                  </div>
                </div>

                {/* 2. Primary Chemistry: pH, EC, Organic Carbon */}
                <div className="p-4 bg-stone-50 dark:bg-stone-800/40 rounded-2xl border border-stone-100 dark:border-stone-800 space-y-3">
                  <h4 className="text-xs font-black text-stone-800 dark:text-stone-200 uppercase tracking-wider">
                    {isKannada ? 'ಪ್ರಾಥಮಿಕ ಗುಣಲಕ್ಷಣಗಳು' : 'Primary Soil Chemistry'}
                  </h4>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    {/* pH */}
                    <div>
                      <label className="text-[10px] font-bold text-stone-500 dark:text-stone-400 block mb-1">
                        pH (0 - 14)
                      </label>
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        max="14"
                        placeholder="e.g. 6.5"
                        value={form.ph}
                        onChange={e => setForm({ ...form, ph: e.target.value })}
                        className="w-full px-3 py-2 bg-white dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-xl text-xs font-semibold text-stone-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-600"
                      />
                    </div>

                    {/* EC */}
                    <div>
                      <label className="text-[10px] font-bold text-stone-500 dark:text-stone-400 block mb-1">
                        EC (Electrical Conductivity)
                      </label>
                      <div className="flex gap-1.5">
                        <input
                          type="number"
                          step="0.01"
                          min="0"
                          placeholder="e.g. 0.45"
                          value={form.ec}
                          onChange={e => setForm({ ...form, ec: e.target.value })}
                          className="w-full px-3 py-2 bg-white dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-xl text-xs font-semibold text-stone-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-600"
                        />
                        <input
                          type="text"
                          placeholder="Unit"
                          value={form.ecUnit}
                          onChange={e => setForm({ ...form, ecUnit: e.target.value })}
                          className="w-20 px-2 py-2 bg-white dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-xl text-xs font-semibold text-stone-900 dark:text-white"
                        />
                      </div>
                    </div>

                    {/* Organic Carbon */}
                    <div>
                      <label className="text-[10px] font-bold text-stone-500 dark:text-stone-400 block mb-1">
                        {isKannada ? 'ಸಾವಯವ ಇಂಗಾಲ' : 'Organic Carbon (OC)'}
                      </label>
                      <div className="flex gap-1.5">
                        <input
                          type="number"
                          step="0.01"
                          min="0"
                          placeholder="e.g. 0.75"
                          value={form.organicCarbon}
                          onChange={e => setForm({ ...form, organicCarbon: e.target.value })}
                          className="w-full px-3 py-2 bg-white dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-xl text-xs font-semibold text-stone-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-600"
                        />
                        <input
                          type="text"
                          placeholder="Unit"
                          value={form.organicCarbonUnit}
                          onChange={e => setForm({ ...form, organicCarbonUnit: e.target.value })}
                          className="w-16 px-2 py-2 bg-white dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-xl text-xs font-semibold text-stone-900 dark:text-white"
                        />
                      </div>
                    </div>
                  </div>
                </div>

                {/* 3. Macronutrients: Nitrogen (N), Phosphorus (P), Potassium (K) */}
                <div className="p-4 bg-stone-50 dark:bg-stone-800/40 rounded-2xl border border-stone-100 dark:border-stone-800 space-y-3">
                  <h4 className="text-xs font-black text-stone-800 dark:text-stone-200 uppercase tracking-wider">
                    {isKannada ? 'ಪ್ರಮುಖ ಪೋಷಕಾಂಶಗಳು (N, P, K)' : 'Major Nutrients (N, P, K)'}
                  </h4>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    {/* Nitrogen */}
                    <div>
                      <label className="text-[10px] font-bold text-stone-500 dark:text-stone-400 block mb-1">
                        {isKannada ? 'ಸಾರಜನಕ (Nitrogen - N)' : 'Nitrogen (N)'}
                      </label>
                      <div className="flex gap-1.5">
                        <input
                          type="number"
                          step="0.01"
                          min="0"
                          placeholder="e.g. 210"
                          value={form.nitrogen}
                          onChange={e => setForm({ ...form, nitrogen: e.target.value })}
                          className="w-full px-3 py-2 bg-white dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-xl text-xs font-semibold text-stone-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-600"
                        />
                        <input
                          type="text"
                          value={form.nitrogenUnit}
                          onChange={e => setForm({ ...form, nitrogenUnit: e.target.value })}
                          className="w-20 px-2 py-2 bg-white dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-xl text-xs font-semibold text-stone-900 dark:text-white"
                        />
                      </div>
                    </div>

                    {/* Phosphorus */}
                    <div>
                      <label className="text-[10px] font-bold text-stone-500 dark:text-stone-400 block mb-1">
                        {isKannada ? 'ರಂಜಕ (Phosphorus - P)' : 'Phosphorus (P)'}
                      </label>
                      <div className="flex gap-1.5">
                        <input
                          type="number"
                          step="0.01"
                          min="0"
                          placeholder="e.g. 18.5"
                          value={form.phosphorus}
                          onChange={e => setForm({ ...form, phosphorus: e.target.value })}
                          className="w-full px-3 py-2 bg-white dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-xl text-xs font-semibold text-stone-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-600"
                        />
                        <input
                          type="text"
                          value={form.phosphorusUnit}
                          onChange={e => setForm({ ...form, phosphorusUnit: e.target.value })}
                          className="w-20 px-2 py-2 bg-white dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-xl text-xs font-semibold text-stone-900 dark:text-white"
                        />
                      </div>
                    </div>

                    {/* Potassium */}
                    <div>
                      <label className="text-[10px] font-bold text-stone-500 dark:text-stone-400 block mb-1">
                        {isKannada ? 'ಪೊಟ್ಯಾಷ್ (Potassium - K)' : 'Potassium (K)'}
                      </label>
                      <div className="flex gap-1.5">
                        <input
                          type="number"
                          step="0.01"
                          min="0"
                          placeholder="e.g. 145"
                          value={form.potassium}
                          onChange={e => setForm({ ...form, potassium: e.target.value })}
                          className="w-full px-3 py-2 bg-white dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-xl text-xs font-semibold text-stone-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-600"
                        />
                        <input
                          type="text"
                          value={form.potassiumUnit}
                          onChange={e => setForm({ ...form, potassiumUnit: e.target.value })}
                          className="w-20 px-2 py-2 bg-white dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-xl text-xs font-semibold text-stone-900 dark:text-white"
                        />
                      </div>
                    </div>
                  </div>
                </div>

                {/* 4. Secondary & Micronutrients (Expandable) */}
                <div className="p-4 bg-stone-50 dark:bg-stone-800/40 rounded-2xl border border-stone-100 dark:border-stone-800">
                  <button
                    type="button"
                    onClick={() => setShowMicronutrients(!showMicronutrients)}
                    className="w-full flex items-center justify-between text-left text-xs font-black text-stone-800 dark:text-stone-200 uppercase tracking-wider cursor-pointer"
                  >
                    <span>{isKannada ? 'ದ್ವಿತೀಯ ಮತ್ತು ಲಘು ಪೋಷಕಾಂಶಗಳು (ಐಚ್ಛಿಕ)' : 'Secondary & Micronutrients (Optional)'}</span>
                    {showMicronutrients ? <ChevronUpIcon className="w-4 h-4" /> : <ChevronDownIcon className="w-4 h-4" />}
                  </button>

                  {showMicronutrients && (
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mt-4">
                      {/* Sulphur */}
                      <div>
                        <label className="text-[10px] font-bold text-stone-500 dark:text-stone-400 block mb-1">Sulphur (S)</label>
                        <div className="flex gap-1.5">
                          <input
                            type="number"
                            step="0.01"
                            min="0"
                            placeholder="e.g. 12"
                            value={form.sulphur}
                            onChange={e => setForm({ ...form, sulphur: e.target.value })}
                            className="w-full px-3 py-2 bg-white dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-xl text-xs font-semibold text-stone-900 dark:text-white"
                          />
                          <input
                            type="text"
                            value={form.sulphurUnit}
                            onChange={e => setForm({ ...form, sulphurUnit: e.target.value })}
                            className="w-16 px-2 py-2 bg-white dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-xl text-xs font-semibold text-stone-900 dark:text-white"
                          />
                        </div>
                      </div>

                      {/* Zinc */}
                      <div>
                        <label className="text-[10px] font-bold text-stone-500 dark:text-stone-400 block mb-1">Zinc (Zn)</label>
                        <div className="flex gap-1.5">
                          <input
                            type="number"
                            step="0.01"
                            min="0"
                            placeholder="e.g. 0.85"
                            value={form.zinc}
                            onChange={e => setForm({ ...form, zinc: e.target.value })}
                            className="w-full px-3 py-2 bg-white dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-xl text-xs font-semibold text-stone-900 dark:text-white"
                          />
                          <input
                            type="text"
                            value={form.zincUnit}
                            onChange={e => setForm({ ...form, zincUnit: e.target.value })}
                            className="w-16 px-2 py-2 bg-white dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-xl text-xs font-semibold text-stone-900 dark:text-white"
                          />
                        </div>
                      </div>

                      {/* Iron */}
                      <div>
                        <label className="text-[10px] font-bold text-stone-500 dark:text-stone-400 block mb-1">Iron (Fe)</label>
                        <div className="flex gap-1.5">
                          <input
                            type="number"
                            step="0.01"
                            min="0"
                            placeholder="e.g. 4.2"
                            value={form.iron}
                            onChange={e => setForm({ ...form, iron: e.target.value })}
                            className="w-full px-3 py-2 bg-white dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-xl text-xs font-semibold text-stone-900 dark:text-white"
                          />
                          <input
                            type="text"
                            value={form.ironUnit}
                            onChange={e => setForm({ ...form, ironUnit: e.target.value })}
                            className="w-16 px-2 py-2 bg-white dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-xl text-xs font-semibold text-stone-900 dark:text-white"
                          />
                        </div>
                      </div>

                      {/* Manganese */}
                      <div>
                        <label className="text-[10px] font-bold text-stone-500 dark:text-stone-400 block mb-1">Manganese (Mn)</label>
                        <div className="flex gap-1.5">
                          <input
                            type="number"
                            step="0.01"
                            min="0"
                            placeholder="e.g. 2.1"
                            value={form.manganese}
                            onChange={e => setForm({ ...form, manganese: e.target.value })}
                            className="w-full px-3 py-2 bg-white dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-xl text-xs font-semibold text-stone-900 dark:text-white"
                          />
                          <input
                            type="text"
                            value={form.manganeseUnit}
                            onChange={e => setForm({ ...form, manganeseUnit: e.target.value })}
                            className="w-16 px-2 py-2 bg-white dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-xl text-xs font-semibold text-stone-900 dark:text-white"
                          />
                        </div>
                      </div>

                      {/* Copper */}
                      <div>
                        <label className="text-[10px] font-bold text-stone-500 dark:text-stone-400 block mb-1">Copper (Cu)</label>
                        <div className="flex gap-1.5">
                          <input
                            type="number"
                            step="0.01"
                            min="0"
                            placeholder="e.g. 0.45"
                            value={form.copper}
                            onChange={e => setForm({ ...form, copper: e.target.value })}
                            className="w-full px-3 py-2 bg-white dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-xl text-xs font-semibold text-stone-900 dark:text-white"
                          />
                          <input
                            type="text"
                            value={form.copperUnit}
                            onChange={e => setForm({ ...form, copperUnit: e.target.value })}
                            className="w-16 px-2 py-2 bg-white dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-xl text-xs font-semibold text-stone-900 dark:text-white"
                          />
                        </div>
                      </div>

                      {/* Boron */}
                      <div>
                        <label className="text-[10px] font-bold text-stone-500 dark:text-stone-400 block mb-1">Boron (B)</label>
                        <div className="flex gap-1.5">
                          <input
                            type="number"
                            step="0.01"
                            min="0"
                            placeholder="e.g. 0.35"
                            value={form.boron}
                            onChange={e => setForm({ ...form, boron: e.target.value })}
                            className="w-full px-3 py-2 bg-white dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-xl text-xs font-semibold text-stone-900 dark:text-white"
                          />
                          <input
                            type="text"
                            value={form.boronUnit}
                            onChange={e => setForm({ ...form, boronUnit: e.target.value })}
                            className="w-16 px-2 py-2 bg-white dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-xl text-xs font-semibold text-stone-900 dark:text-white"
                          />
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                {/* 5. Laboratory Info & Notes */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="text-[11px] font-black uppercase tracking-wider text-stone-600 dark:text-stone-300 block mb-1">
                      {isKannada ? 'ಪ್ರಯೋಗಾಲಯದ ಹೆಸರು' : 'Laboratory Name'}
                    </label>
                    <input
                      type="text"
                      placeholder={isKannada ? 'ಉದಾ: ಕೃಷಿ ವಿಜ್ಞಾನ ಕೇಂದ್ರ / KVK' : 'e.g. District Soil Testing Lab / KVK'}
                      value={form.laboratoryName}
                      onChange={e => setForm({ ...form, laboratoryName: e.target.value })}
                      className="w-full px-3.5 py-2.5 bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-2xl text-xs font-semibold text-stone-900 dark:text-white"
                    />
                  </div>

                  <div>
                    <label className="text-[11px] font-black uppercase tracking-wider text-stone-600 dark:text-stone-300 block mb-1">
                      {isKannada ? 'ವರದಿ / ಮಾದರಿ ಸಂಖ್ಯೆ' : 'Report / Sample Reference ID'}
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. STL-2024-884"
                      value={form.testReportReference}
                      onChange={e => setForm({ ...form, testReportReference: e.target.value })}
                      className="w-full px-3.5 py-2.5 bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-2xl text-xs font-semibold text-stone-900 dark:text-white"
                    />
                  </div>
                </div>

                <div>
                  <label className="text-[11px] font-black uppercase tracking-wider text-stone-600 dark:text-stone-300 block mb-1">
                    {isKannada ? 'ಟಿಪ್ಪಣಿಗಳು' : 'Notes / Remarks'}
                  </label>
                  <textarea
                    rows={2}
                    placeholder={isKannada ? 'ವರದಿಯ ಇತರ ವಿವರಗಳು ಅಥವಾ ಕಾಮೆಂಟ್‌ಗಳು...' : 'Any remarks or notes from the soil lab...'}
                    value={form.notes}
                    onChange={e => setForm({ ...form, notes: e.target.value })}
                    className="w-full px-3.5 py-2.5 bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-2xl text-xs font-semibold text-stone-900 dark:text-white"
                  />
                </div>

                {/* Form Buttons */}
                <div className="flex items-center justify-end gap-3 pt-3 border-t border-stone-100 dark:border-stone-800">
                  <button
                    type="button"
                    onClick={() => setIsModalOpen(false)}
                    className="px-4 py-2.5 text-xs font-bold text-stone-600 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800 rounded-2xl transition-all cursor-pointer"
                  >
                    {isKannada ? 'ರದ್ದುಮಾಡಿ' : 'Cancel'}
                  </button>
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="px-6 py-2.5 bg-emerald-700 hover:bg-emerald-800 text-white rounded-2xl font-bold text-xs shadow-sm transition-all active:scale-95 cursor-pointer disabled:opacity-50"
                  >
                    {isSubmitting 
                      ? (isKannada ? 'ಉಳಿಸಲಾಗುತ್ತಿದೆ...' : 'Saving...') 
                      : (isKannada ? 'ಉಳಿಸಿ' : 'Save Soil Record')}
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};
