import React, { useState, useEffect, useMemo } from 'react';
import {
  CalendarIcon,
  ExclamationTriangleIcon,
  ClockIcon,
  CheckCircleIcon,
  ArrowPathIcon,
  ChatBubbleLeftRightIcon,
  HomeModernIcon,
  MapPinIcon,
  ChevronRightIcon,
  InformationCircleIcon,
  ArrowRightIcon,
  ShieldCheckIcon,
  BuildingStorefrontIcon,
} from '@heroicons/react/24/outline';
import { DailyFarmIntelligenceCore } from '../services/dailyIntelligenceService';
import { fetchDailyIntelligence } from '../services/dailyIntelligenceClient';
import { DailyFarmMarketData } from '../services/dailyIntelligenceMandiIntegrationService';
import { DailyFarmSoilData } from '../services/dailyIntelligenceSoilIntegrationService';
import {
  getDiscoverableFarmTools,
  DailyFarmToolEntry,
  FarmToolId,
} from '../services/dailyIntelligenceToolsIntegrationService';
import {
  DailyIntelligenceAction,
  DailyIntelligenceActionId,
  getDailyIntelligenceActions,
} from '../services/dailyIntelligenceActionService';

export interface DailyFarmIntelligenceWithMarket extends DailyFarmIntelligenceCore {
  market?: DailyFarmMarketData;
  soil?: DailyFarmSoilData;
}

export interface DailyIntelligenceProps {
  isKannada?: boolean;
  referenceDate?: string;
  onNavigateToProfile?: () => void;
  onNavigateToMemory?: (memoryId?: string) => void;
  onNavigateToGuru?: () => void;
  onNavigateToSoil?: (soilRecordId?: string) => void;
  onNavigateToMandi?: () => void;
  onNavigateToTools?: (toolId?: FarmToolId) => void;
  // Optional dependency injection for deterministic testing
  initialData?: DailyFarmIntelligenceWithMarket | null;
  customFetcher?: typeof fetchDailyIntelligence;
}

export const DailyIntelligence: React.FC<DailyIntelligenceProps> = ({
  isKannada = false,
  referenceDate,
  onNavigateToProfile,
  onNavigateToMemory,
  onNavigateToGuru,
  onNavigateToSoil,
  onNavigateToMandi,
  onNavigateToTools,
  initialData,
  customFetcher,
}) => {
  const [data, setData] = useState<DailyFarmIntelligenceWithMarket | null>(initialData || null);
  const [isLoading, setIsLoading] = useState<boolean>(!initialData);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [is401, setIs401] = useState<boolean>(false);

  const fetcher = customFetcher || fetchDailyIntelligence;

  const loadIntelligence = async () => {
    setIsLoading(true);
    setErrorMessage(null);
    setIs401(false);

    try {
      const res = await fetcher({ referenceDate });
      if (res.success && res.data) {
        setData(res.data);
      } else {
        if (res.statusCode === 401) {
          setIs401(true);
          setErrorMessage(
            isKannada
              ? 'ನಿಮ್ಮ ಜಮೀನಿನ ಮಾಹಿತಿ ನೋಡಲು ದಯವಿಟ್ಟು ಲಾಗಿನ್ ಆಗಿ.'
              : 'Please sign in to view your farm intelligence.'
          );
        } else {
          setErrorMessage(
            isKannada
              ? 'ದೈನಂದಿನ ಕೃಷಿ ಮಾಹಿತಿ ಸದ್ಯಕ್ಕೆ ಲಭ್ಯವಿಲ್ಲ.'
              : 'Daily farm intelligence is temporarily unavailable.'
          );
        }
      }
    } catch {
      setErrorMessage(
        isKannada
          ? 'ದೈನಂದಿನ ಕೃಷಿ ಮಾಹಿತಿ ಸದ್ಯಕ್ಕೆ ಲಭ್ಯವಿಲ್ಲ.'
          : 'Daily farm intelligence is temporarily unavailable.'
      );
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (!initialData) {
      loadIntelligence();
    }
  }, [referenceDate]);

  const discoverableTools = useMemo(() => {
    return getDiscoverableFarmTools({
      profile: data?.profileContext ? {
        crop: data.profileContext.crop,
        farmArea: data.profileContext.farmArea,
      } : null,
      isKannada,
    });
  }, [data?.profileContext, isKannada]);

  // ----------------------------------------------------
  // 1. LOADING STATE
  // ----------------------------------------------------
  if (isLoading) {
    return (
      <div
        id="daily-intelligence-loading"
        className="w-full max-w-4xl mx-auto p-4 sm:p-6 space-y-4"
      >
        <div className="bg-white dark:bg-stone-900 rounded-2xl p-6 border border-stone-200 dark:border-stone-800 animate-pulse space-y-4">
          <div className="h-6 bg-stone-200 dark:bg-stone-800 rounded-md w-1/3" />
          <div className="h-4 bg-stone-200 dark:bg-stone-800 rounded-md w-1/2" />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="bg-white dark:bg-stone-900 rounded-2xl p-6 border border-stone-200 dark:border-stone-800 animate-pulse h-40" />
          <div className="bg-white dark:bg-stone-900 rounded-2xl p-6 border border-stone-200 dark:border-stone-800 animate-pulse h-40" />
        </div>
        <div className="flex items-center justify-center py-6">
          <ArrowPathIcon className="w-6 h-6 text-green-700 animate-spin mr-2" />
          <span className="text-sm font-bold text-stone-600 dark:text-stone-300">
            {isKannada ? 'ಮಾಹಿತಿ ಲೋಡ್ ಆಗುತ್ತಿದೆ...' : 'Loading Daily Farm Intelligence...'}
          </span>
        </div>
      </div>
    );
  }

  // ----------------------------------------------------
  // 2. ERROR STATE (401 OR SERVER ERROR)
  // ----------------------------------------------------
  if (errorMessage || !data) {
    return (
      <div
        id="daily-intelligence-error"
        className="w-full max-w-4xl mx-auto p-4 sm:p-6"
      >
        <div className="bg-white dark:bg-stone-900 rounded-2xl p-6 sm:p-8 border border-stone-200 dark:border-stone-800 shadow-xs text-center space-y-4">
          <div className="w-12 h-12 mx-auto rounded-full bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-400 flex items-center justify-center">
            <ExclamationTriangleIcon className="w-6 h-6" />
          </div>
          <div className="space-y-1">
            <h2 className="text-base font-bold text-stone-900 dark:text-white">
              {isKannada ? 'ದೈನಂದಿನ ಕೃಷಿ ಮಾಹಿತಿ' : 'Daily Farm Intelligence'}
            </h2>
            <p className="text-sm text-stone-600 dark:text-stone-300">
              {errorMessage ||
                (isKannada
                  ? 'ದೈನಂದಿನ ಕೃಷಿ ಮಾಹಿತಿ ಸದ್ಯಕ್ಕೆ ಲಭ್ಯವಿಲ್ಲ.'
                  : 'Daily farm intelligence is temporarily unavailable.')}
            </p>
          </div>
          {!is401 && (
            <button
              id="btn-retry-daily-intelligence"
              onClick={loadIntelligence}
              className="min-h-[44px] px-5 py-2.5 bg-green-700 hover:bg-green-800 text-white font-bold rounded-xl text-sm transition-colors inline-flex items-center gap-2 cursor-pointer shadow-xs"
            >
              <ArrowPathIcon className="w-4 h-4" />
              <span>{isKannada ? 'ಮರುಪ್ರಯತ್ನಿಸಿ' : 'Retry'}</span>
            </button>
          )}
        </div>
      </div>
    );
  }

  const {
    safetyState,
    referenceDate: returnedDate,
    profileContext,
    followUps,
    problemStatus,
    recentActivity,
  } = data;

  const totalActiveFollowUps = followUps?.summary?.totalActiveFollowUps || 0;
  const overdueList = followUps?.overdue || [];
  const dueTodayList = followUps?.dueToday || [];
  const upcomingList = followUps?.upcoming || [];

  return (
    <div
      id="daily-intelligence-view"
      className="w-full max-w-4xl mx-auto p-4 sm:p-6 pb-24 space-y-6"
    >
      {/* ==================================================== */}
      {/* A. TODAY / DAILY HEADER                              */}
      {/* ==================================================== */}
      <header
        id="daily-intelligence-header"
        className="bg-white dark:bg-stone-900 rounded-2xl p-5 sm:p-6 border border-stone-200 dark:border-stone-800 shadow-xs space-y-3"
      >
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div>
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-green-600 shrink-0" />
              <h1 className="text-lg sm:text-xl font-black text-stone-900 dark:text-white tracking-tight">
                {isKannada ? "ಇಂದಿನ ಕೃಷಿ ಮಾಹಿತಿ" : "Today's Farm Intelligence"}
              </h1>
            </div>
            <div className="flex items-center gap-1.5 text-xs text-stone-500 dark:text-stone-400 mt-1">
              <CalendarIcon className="w-4 h-4 text-stone-400" />
              <span className="font-semibold" id="intelligence-reference-date">
                {isKannada ? `ದಿನಾಂಕ: ${returnedDate}` : `Date: ${returnedDate}`}
              </span>
            </div>
          </div>

          {/* Safety State Badge */}
          <div className="flex items-center">
            {safetyState === 'READY' ? (
              <span
                id="badge-safety-ready"
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800"
              >
                <ShieldCheckIcon className="w-3.5 h-3.5 text-emerald-600" />
                <span>{isKannada ? 'ವಿವರಗಳು ಸಕ್ರಿಯವಾಗಿವೆ' : 'Farm Records Active'}</span>
              </span>
            ) : (
              <span
                id="badge-safety-limited-data"
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800"
              >
                <InformationCircleIcon className="w-3.5 h-3.5 text-amber-600" />
                <span>{isKannada ? 'ಹೆಚ್ಚಿನ ಮಾಹಿತಿ ಅಗತ್ಯವಿದೆ' : 'Limited Data'}</span>
              </span>
            )}
          </div>
        </div>

        {/* Factual Contextual Subtitle based strictly on safety state */}
        <p
          id="intelligence-context-message"
          className="text-xs text-stone-600 dark:text-stone-300 leading-relaxed border-t border-stone-100 dark:border-stone-800 pt-3"
        >
          {safetyState === 'READY'
            ? isKannada
              ? 'ನಿಮ್ಮ ಜಮೀನಿನ ಪ್ರೊಫೈಲ್ ಮತ್ತು ನೆನಪುಗಳ ಆಧಾರದ ಮೇಲೆ ಸಕ್ರಿಯ ಪರಿಶೀಲನೆಗಳು ಹಾಗೂ ಸಮಸ್ಯೆಗಳನ್ನು ಕೆಳಗೆ ಪಟ್ಟಿ ಮಾಡಲಾಗಿದೆ.'
              : 'Active follow-ups and logged farm problem statuses based on your verified farm records.'
            : isKannada
              ? 'ನಿಮ್ಮ ಜಮೀನಿನ ಸಂಪೂರ್ಣ ಮಾಹಿತಿಗಾಗಿ ಪ್ರೊಫೈಲ್ ಅಥವಾ ನೆನಪುಗಳನ್ನು ದಾಖಲಿಸಿ.'
              : 'More farm records are needed for complete intelligence. Complete your farm profile or record farm events.'}
        </p>
      </header>

      {/* ==================================================== */}
      {/* 4. LIMITED_DATA CALLOUT BANNER                       */}
      {/* ==================================================== */}
      {safetyState === 'LIMITED_DATA' && (
        <section
          id="limited-data-banner"
          className="bg-amber-50/70 dark:bg-amber-950/30 rounded-2xl p-4 sm:p-5 border border-amber-200 dark:border-amber-800/60 space-y-3"
        >
          <div className="flex items-start gap-3">
            <InformationCircleIcon className="w-5 h-5 text-amber-700 dark:text-amber-400 shrink-0 mt-0.5" />
            <div className="space-y-1 flex-1">
              <h2 className="text-sm font-bold text-amber-900 dark:text-amber-200">
                {isKannada ? 'ಜಮೀನಿನ ಹೆಚ್ಚಿನ ವಿವರಗಳನ್ನು ಸೇರಿಸಿ' : 'Complete Your Farm Information'}
              </h2>
              <p className="text-xs text-amber-800/90 dark:text-amber-300 leading-relaxed">
                {isKannada
                  ? 'ದೈನಂದಿನ ಪೂರ್ಣ ಕೃಷಿ ನಿರ್ವಹಣೆಗಾಗಿ ಜಮೀನಿನ ಬೆಳೆ ವಿವರ ಅಥವಾ ಇತ್ತೀಚಿನ ಕೃಷಿ ಘಟನೆಗಳನ್ನು ದಾಖಲಿಸಿ.'
                  : 'To unlock full daily farm tracking, complete your farm profile or log your active crops and events.'}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2 pt-1">
            {onNavigateToProfile && (
              <button
                type="button"
                id="btn-nav-profile-from-limited"
                onClick={onNavigateToProfile}
                className="min-h-[44px] px-4 py-2 bg-white dark:bg-stone-900 hover:bg-stone-50 dark:hover:bg-stone-800 text-stone-900 dark:text-white font-bold text-xs rounded-xl border border-stone-200 dark:border-stone-700 transition-colors inline-flex items-center gap-1.5 cursor-pointer shadow-2xs"
              >
                <HomeModernIcon className="w-4 h-4 text-green-700 dark:text-green-400" />
                <span>{isKannada ? 'ಜಮೀನಿನ ವಿವರ ಭರ್ತಿ ಮಾಡಿ' : 'Complete Farm Profile'}</span>
                <ChevronRightIcon className="w-3.5 h-3.5 text-stone-400" />
              </button>
            )}
            {onNavigateToMemory && (
              <button
                type="button"
                id="btn-nav-memory-from-limited"
                onClick={() => onNavigateToMemory()}
                className="min-h-[44px] px-4 py-2 bg-white dark:bg-stone-900 hover:bg-stone-50 dark:hover:bg-stone-800 text-stone-900 dark:text-white font-bold text-xs rounded-xl border border-stone-200 dark:border-stone-700 transition-colors inline-flex items-center gap-1.5 cursor-pointer shadow-2xs"
              >
                <ClockIcon className="w-4 h-4 text-green-700 dark:text-green-400" />
                <span>{isKannada ? 'ನೆನಪು ದಾಖಲಿಸಿ' : 'Record Farm Memory'}</span>
                <ChevronRightIcon className="w-3.5 h-3.5 text-stone-400" />
              </button>
            )}
          </div>
        </section>
      )}

      {/* ==================================================== */}
      {/* E. FARM CONTEXT (ONLY IF RETURNED)                  */}
      {/* ==================================================== */}
      {profileContext && (
        <section
          id="farm-context-card"
          className="bg-white dark:bg-stone-900 rounded-2xl p-5 sm:p-6 border border-stone-200 dark:border-stone-800 shadow-xs space-y-3"
        >
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-black uppercase tracking-wider text-stone-500 dark:text-stone-400">
              {isKannada ? 'ಜಮೀನಿನ ಪ್ರೊಫೈಲ್ ಮಾಹಿತಿ' : 'Farm Profile Context'}
            </h2>
            {onNavigateToProfile && (
              <button
                type="button"
                id="btn-edit-farm-context"
                onClick={onNavigateToProfile}
                className="min-h-[44px] px-2.5 text-xs font-bold text-green-700 dark:text-green-400 hover:underline inline-flex items-center gap-1 cursor-pointer"
              >
                <span>{isKannada ? 'ಬದಲಾಯಿಸಿ' : 'View Profile'}</span>
                <ChevronRightIcon className="w-3 h-3" />
              </button>
            )}
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1 text-xs">
            <div className="space-y-0.5">
              <p className="text-stone-500 dark:text-stone-400 text-[11px]">
                {isKannada ? 'ರೈತರ ಹೆಸರು' : 'Farmer'}
              </p>
              <p className="font-bold text-stone-900 dark:text-white truncate" id="ctx-farmer-name">
                {profileContext.farmerName}
              </p>
            </div>
            <div className="space-y-0.5">
              <p className="text-stone-500 dark:text-stone-400 text-[11px]">
                {isKannada ? 'ಪ್ರಮುಖ ಬೆಳೆ' : 'Crop'}
              </p>
              <p className="font-bold text-stone-900 dark:text-white truncate" id="ctx-crop">
                {profileContext.crop}
              </p>
            </div>
            <div className="space-y-0.5">
              <p className="text-stone-500 dark:text-stone-400 text-[11px]">
                {isKannada ? 'ಜಿಲ್ಲೆ' : 'District'}
              </p>
              <p className="font-bold text-stone-900 dark:text-white truncate" id="ctx-district">
                {profileContext.district}
              </p>
            </div>
            {profileContext.farmArea && (
              <div className="space-y-0.5">
                <p className="text-stone-500 dark:text-stone-400 text-[11px]">
                  {isKannada ? 'ವಿಸ್ತೀರ್ಣ' : 'Farm Area'}
                </p>
                <p className="font-bold text-stone-900 dark:text-white truncate" id="ctx-farm-area">
                  {profileContext.farmArea}
                </p>
              </div>
            )}
          </div>
        </section>
      )}

      {/* ==================================================== */}
      {/* B. FOLLOW-UP SECTION                                 */}
      {/* ==================================================== */}
      <section
        id="daily-follow-ups-section"
        className="bg-white dark:bg-stone-900 rounded-2xl p-5 sm:p-6 border border-stone-200 dark:border-stone-800 shadow-xs space-y-4"
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <ClockIcon className="w-5 h-5 text-stone-700 dark:text-stone-300" />
            <h2 className="text-sm sm:text-base font-black text-stone-900 dark:text-white">
              {isKannada ? 'ಮುಂದಿನ ಪರಿಶೀಲನೆಗಳು' : 'Follow-up Signals'}
            </h2>
          </div>
          <span
            id="follow-ups-count-badge"
            className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-stone-100 dark:bg-stone-800 text-stone-700 dark:text-stone-300"
          >
            {totalActiveFollowUps} {isKannada ? 'ಸಕ್ರಿಯ' : 'active'}
          </span>
        </div>

        {totalActiveFollowUps === 0 ? (
          <div
            id="no-follow-ups-message"
            className="p-6 text-center rounded-xl bg-stone-50 dark:bg-stone-800/40 border border-dashed border-stone-200 dark:border-stone-800 text-stone-500 dark:text-stone-400 text-xs font-medium"
          >
            {isKannada ? 'ಯಾವುದೇ ಮುಂಬರುವ ಪರಿಶೀಲನೆಗಳಿಲ್ಲ' : 'No follow-ups recorded'}
          </div>
        ) : (
          <div className="space-y-4">
            {/* Overdue Subcategory */}
            {overdueList.length > 0 && (
              <div id="category-overdue" className="space-y-2">
                <div className="flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-rose-600" />
                  <h3 className="text-xs font-bold uppercase tracking-wider text-rose-700 dark:text-rose-400">
                    {isKannada ? 'ಅವಧಿ ಮೀರಿದೆ' : 'Overdue'} ({overdueList.length})
                  </h3>
                </div>
                <div className="space-y-2">
                  {overdueList.map((item) => (
                    <div
                      key={item.id}
                      id={`follow-up-${item.id}`}
                      onClick={() => onNavigateToMemory && onNavigateToMemory(item.id)}
                      className={`p-3.5 rounded-xl border border-rose-200 dark:border-rose-900/50 bg-rose-50/40 dark:bg-rose-950/20 text-xs space-y-1.5 transition-all ${
                        onNavigateToMemory ? 'cursor-pointer hover:border-rose-300' : ''
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="space-y-0.5">
                          <p className="font-bold text-stone-900 dark:text-white text-sm">
                            {item.title}
                          </p>
                          <p className="text-stone-500 dark:text-stone-400 text-[11px]">
                            {item.crop} • {item.eventType}
                          </p>
                        </div>
                        <span className="px-2 py-0.5 rounded-md font-bold text-[11px] bg-rose-100 dark:bg-rose-900/80 text-rose-800 dark:text-rose-200 shrink-0">
                          {item.daysOverdue}{' '}
                          {isKannada
                            ? `${item.daysOverdue === 1 ? 'ದಿನ' : 'ದಿನಗಳು'} ಮೀರಿದೆ`
                            : `day${item.daysOverdue === 1 ? '' : 's'} overdue`}
                        </span>
                      </div>
                      <div className="text-[11px] text-stone-500 dark:text-stone-400 flex items-center justify-between">
                        <span>
                          {isKannada ? 'ನಿಗದಿತ ದಿನಾಂಕ:' : 'Due Date:'} {item.followUpDate}
                        </span>
                        {onNavigateToMemory && (
                          <span className="text-rose-700 dark:text-rose-300 font-bold flex items-center gap-0.5">
                            {isKannada ? 'ವಿವರ' : 'View'} <ChevronRightIcon className="w-3 h-3" />
                          </span>
                        )}
                      </div>
                      {item.farmerNotes && (
                        <p className="text-[11px] text-stone-600 dark:text-stone-300 italic bg-white/60 dark:bg-stone-900/60 p-1.5 rounded">
                          {item.farmerNotes}
                        </p>
                      )}
                      {onNavigateToMemory && (
                        <div className="pt-2 flex justify-end">
                          <button
                            type="button"
                            id={`btn-action-followup-${item.id}`}
                            onClick={(e) => {
                              e.stopPropagation();
                              onNavigateToMemory(item.id);
                            }}
                            className="min-h-[44px] px-3.5 py-2 bg-rose-100 hover:bg-rose-200 dark:bg-rose-900/60 dark:hover:bg-rose-800 text-rose-900 dark:text-rose-100 font-bold rounded-xl text-xs transition-colors inline-flex items-center gap-1.5 cursor-pointer"
                          >
                            <span>{isKannada ? 'ಜಮೀನಿನ ನೆನಪು ತೆರೆಯಿರಿ' : 'Open Farm Memory'}</span>
                            <ArrowRightIcon className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Due Today Subcategory */}
            {dueTodayList.length > 0 && (
              <div id="category-due-today" className="space-y-2">
                <div className="flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-amber-500" />
                  <h3 className="text-xs font-bold uppercase tracking-wider text-amber-700 dark:text-amber-400">
                    {isKannada ? 'ಇಂದೇ ಪರಿಶೀಲಿಸಿ' : 'Due Today'} ({dueTodayList.length})
                  </h3>
                </div>
                <div className="space-y-2">
                  {dueTodayList.map((item) => (
                    <div
                      key={item.id}
                      id={`follow-up-${item.id}`}
                      onClick={() => onNavigateToMemory && onNavigateToMemory(item.id)}
                      className={`p-3.5 rounded-xl border border-amber-200 dark:border-amber-900/50 bg-amber-50/40 dark:bg-amber-950/20 text-xs space-y-1.5 transition-all ${
                        onNavigateToMemory ? 'cursor-pointer hover:border-amber-300' : ''
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="space-y-0.5">
                          <p className="font-bold text-stone-900 dark:text-white text-sm">
                            {item.title}
                          </p>
                          <p className="text-stone-500 dark:text-stone-400 text-[11px]">
                            {item.crop} • {item.eventType}
                          </p>
                        </div>
                        <span className="px-2 py-0.5 rounded-md font-bold text-[11px] bg-amber-100 dark:bg-amber-900/80 text-amber-800 dark:text-amber-200 shrink-0">
                          {isKannada ? 'ಇಂದು' : 'Today'}
                        </span>
                      </div>
                      <div className="text-[11px] text-stone-500 dark:text-stone-400 flex items-center justify-between">
                        <span>
                          {isKannada ? 'ನಿಗದಿತ ದಿನಾಂಕ:' : 'Due Date:'} {item.followUpDate}
                        </span>
                        {onNavigateToMemory && (
                          <span className="text-amber-700 dark:text-amber-300 font-bold flex items-center gap-0.5">
                            {isKannada ? 'ವಿವರ' : 'View'} <ChevronRightIcon className="w-3 h-3" />
                          </span>
                        )}
                      </div>
                      {item.farmerNotes && (
                        <p className="text-[11px] text-stone-600 dark:text-stone-300 italic bg-white/60 dark:bg-stone-900/60 p-1.5 rounded">
                          {item.farmerNotes}
                        </p>
                      )}
                      {onNavigateToMemory && (
                        <div className="pt-2 flex justify-end">
                          <button
                            type="button"
                            id={`btn-action-followup-${item.id}`}
                            onClick={(e) => {
                              e.stopPropagation();
                              onNavigateToMemory(item.id);
                            }}
                            className="min-h-[44px] px-3.5 py-2 bg-amber-100 hover:bg-amber-200 dark:bg-amber-900/60 dark:hover:bg-amber-800 text-amber-900 dark:text-amber-100 font-bold rounded-xl text-xs transition-colors inline-flex items-center gap-1.5 cursor-pointer"
                          >
                            <span>{isKannada ? 'ಜಮೀನಿನ ನೆನಪು ತೆರೆಯಿರಿ' : 'Open Farm Memory'}</span>
                            <ArrowRightIcon className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Upcoming Subcategory */}
            {upcomingList.length > 0 && (
              <div id="category-upcoming" className="space-y-2">
                <div className="flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-blue-500" />
                  <h3 className="text-xs font-bold uppercase tracking-wider text-blue-700 dark:text-blue-400">
                    {isKannada ? 'ಮುಂಬರುವ ದಿನಗಳು (ಮುಂದಿನ 7 ದಿನಗಳು)' : 'Upcoming (Next 7 Days)'} ({upcomingList.length})
                  </h3>
                </div>
                <div className="space-y-2">
                  {upcomingList.map((item) => (
                    <div
                      key={item.id}
                      id={`follow-up-${item.id}`}
                      onClick={() => onNavigateToMemory && onNavigateToMemory(item.id)}
                      className={`p-3.5 rounded-xl border border-blue-200 dark:border-blue-900/50 bg-blue-50/40 dark:bg-blue-950/20 text-xs space-y-1.5 transition-all ${
                        onNavigateToMemory ? 'cursor-pointer hover:border-blue-300' : ''
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="space-y-0.5">
                          <p className="font-bold text-stone-900 dark:text-white text-sm">
                            {item.title}
                          </p>
                          <p className="text-stone-500 dark:text-stone-400 text-[11px]">
                            {item.crop} • {item.eventType}
                          </p>
                        </div>
                        <span className="px-2 py-0.5 rounded-md font-bold text-[11px] bg-blue-100 dark:bg-blue-900/80 text-blue-800 dark:text-blue-200 shrink-0">
                          {isKannada
                            ? `ಇನ್ನೂ ${item.daysUntil} ${item.daysUntil === 1 ? 'ದಿನ' : 'ದಿನಗಳು'} ಬಾಕಿ`
                            : `In ${item.daysUntil} day${item.daysUntil === 1 ? '' : 's'}`}
                        </span>
                      </div>
                      <div className="text-[11px] text-stone-500 dark:text-stone-400 flex items-center justify-between">
                        <span>
                          {isKannada ? 'ನಿಗದಿತ ದಿನಾಂಕ:' : 'Due Date:'} {item.followUpDate}
                        </span>
                        {onNavigateToMemory && (
                          <span className="text-blue-700 dark:text-blue-300 font-bold flex items-center gap-0.5">
                            {isKannada ? 'ವಿವರ' : 'View'} <ChevronRightIcon className="w-3 h-3" />
                          </span>
                        )}
                      </div>
                      {item.farmerNotes && (
                        <p className="text-[11px] text-stone-600 dark:text-stone-300 italic bg-white/60 dark:bg-stone-900/60 p-1.5 rounded">
                          {item.farmerNotes}
                        </p>
                      )}
                      {onNavigateToMemory && (
                        <div className="pt-2 flex justify-end">
                          <button
                            type="button"
                            id={`btn-action-followup-${item.id}`}
                            onClick={(e) => {
                              e.stopPropagation();
                              onNavigateToMemory(item.id);
                            }}
                            className="min-h-[44px] px-3.5 py-2 bg-blue-100 hover:bg-blue-200 dark:bg-blue-900/60 dark:hover:bg-blue-800 text-blue-900 dark:text-blue-100 font-bold rounded-xl text-xs transition-colors inline-flex items-center gap-1.5 cursor-pointer"
                          >
                            <span>{isKannada ? 'ಜಮೀನಿನ ನೆನಪು ತೆರೆಯಿರಿ' : 'Open Farm Memory'}</span>
                            <ArrowRightIcon className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </section>

      {/* ==================================================== */}
      {/* C. ACTIVE PROBLEMS SECTION                           */}
      {/* ==================================================== */}
      <section
        id="daily-problems-section"
        className="bg-white dark:bg-stone-900 rounded-2xl p-5 sm:p-6 border border-stone-200 dark:border-stone-800 shadow-xs space-y-4"
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <ExclamationTriangleIcon className="w-5 h-5 text-stone-700 dark:text-stone-300" />
            <h2 className="text-sm sm:text-base font-black text-stone-900 dark:text-white">
              {isKannada ? 'ಸಕ್ರಿಯ ಜಮೀನಿನ ಸಮಸ್ಯೆಗಳು' : 'Active Farm Problems'}
            </h2>
          </div>
          <span
            id="active-problems-total-badge"
            className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-stone-100 dark:bg-stone-800 text-stone-700 dark:text-stone-300"
          >
            {problemStatus.totalActiveCount} {isKannada ? 'ಸಕ್ರಿಯ' : 'active'}
          </span>
        </div>

        {/* Status Count Pills */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
          <div className="p-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/60 text-center">
            <p className="text-[11px] text-amber-700 dark:text-amber-300 font-bold uppercase tracking-wider">
              {isKannada ? 'ಮುಕ್ತ' : 'Open'}
            </p>
            <p className="text-base font-black text-amber-900 dark:text-amber-100" id="count-open-problems">
              {problemStatus.openCount}
            </p>
          </div>
          <div className="p-2.5 rounded-xl bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800/60 text-center">
            <p className="text-[11px] text-blue-700 dark:text-blue-300 font-bold uppercase tracking-wider">
              {isKannada ? 'ಪ್ರಗತಿಯಲ್ಲಿದೆ' : 'In Progress'}
            </p>
            <p className="text-base font-black text-blue-900 dark:text-blue-100" id="count-inprogress-problems">
              {problemStatus.inProgressCount}
            </p>
          </div>
          <div className="p-2.5 rounded-xl bg-purple-50 dark:bg-purple-950/40 border border-purple-200 dark:border-purple-800/60 text-center">
            <p className="text-[11px] text-purple-700 dark:text-purple-300 font-bold uppercase tracking-wider">
              {isKannada ? 'ಮೇಲ್ವಿಚಾರಣೆ' : 'Monitoring'}
            </p>
            <p className="text-base font-black text-purple-900 dark:text-purple-100" id="count-monitoring-problems">
              {problemStatus.monitoringCount}
            </p>
          </div>
          <div className="p-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/60 text-center">
            <p className="text-[11px] text-emerald-700 dark:text-emerald-300 font-bold uppercase tracking-wider">
              {isKannada ? 'ಪರಿಹರಿಸಲಾಗಿದೆ' : 'Resolved'}
            </p>
            <p className="text-base font-black text-emerald-900 dark:text-emerald-100" id="count-resolved-problems">
              {problemStatus.resolvedCount}
            </p>
          </div>
        </div>

        {/* Problem Records List */}
        {problemStatus.activeProblems.length === 0 ? (
          <div
            id="no-active-problems-message"
            className="p-6 text-center rounded-xl bg-stone-50 dark:bg-stone-800/40 border border-dashed border-stone-200 dark:border-stone-800 text-stone-500 dark:text-stone-400 text-xs font-medium"
          >
            {isKannada ? 'ಯಾವುದೇ ಸಕ್ರಿಯ ಸಮಸ್ಯೆಗಳು ದಾಖಲಾಗಿಲ್ಲ' : 'No active problems recorded'}
          </div>
        ) : (
          <div className="space-y-2.5">
            {problemStatus.activeProblems.map((prob) => (
              <div
                key={prob.id}
                id={`problem-record-${prob.id}`}
                onClick={() => onNavigateToMemory && onNavigateToMemory(prob.id)}
                className={`p-3.5 rounded-xl border border-stone-200 dark:border-stone-750 bg-stone-50/60 dark:bg-stone-800/40 text-xs space-y-1.5 transition-all ${
                  onNavigateToMemory ? 'cursor-pointer hover:border-stone-300' : ''
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="space-y-0.5">
                    <p className="font-bold text-stone-900 dark:text-white text-sm">
                      {prob.title}
                    </p>
                    <p className="text-stone-500 dark:text-stone-400 text-[11px]">
                      {prob.crop}
                    </p>
                  </div>
                  <span className="px-2 py-0.5 rounded-md font-bold text-[10px] uppercase tracking-wider bg-stone-200 dark:bg-stone-700 text-stone-800 dark:text-stone-200 shrink-0">
                    {prob.status}
                  </span>
                </div>
                {prob.description && (
                  <p className="text-[11px] text-stone-600 dark:text-stone-300">
                    {prob.description}
                  </p>
                )}
                {(prob.actionTaken || prob.treatmentUsed) && (
                  <div className="text-[11px] text-stone-500 dark:text-stone-400 pt-1 space-y-0.5 border-t border-stone-200/50 dark:border-stone-700/50">
                    {prob.actionTaken && (
                      <p>
                        <span className="font-semibold text-stone-600 dark:text-stone-300">
                          {isKannada ? 'ತೆಗೆದುಕೊಂಡ ಕ್ರಮ:' : 'Action Taken:'}
                        </span>{' '}
                        {prob.actionTaken}
                      </p>
                    )}
                    {prob.treatmentUsed && (
                      <p>
                        <span className="font-semibold text-stone-600 dark:text-stone-300">
                          {isKannada ? 'ಬಳಸಿದ ಚಿಕಿತ್ಸೆ:' : 'Treatment:'}
                        </span>{' '}
                        {prob.treatmentUsed}
                      </p>
                    )}
                  </div>
                )}
                {onNavigateToMemory && (
                  <div className="pt-2 flex justify-end">
                    <button
                      type="button"
                      id={`btn-action-problem-${prob.id}`}
                      onClick={() => onNavigateToMemory(prob.id)}
                      className="min-h-[44px] px-3.5 py-2 bg-stone-100 hover:bg-stone-200 dark:bg-stone-800 dark:hover:bg-stone-700 text-stone-900 dark:text-stone-100 font-bold rounded-xl text-xs transition-colors inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <span>{isKannada ? 'ಜಮೀನಿನ ನೆನಪು ತೆರೆಯಿರಿ' : 'Open Farm Memory'}</span>
                      <ArrowRightIcon className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      {/* ==================================================== */}
      {/* D. RECENT FARM ACTIVITY                              */}
      {/* ==================================================== */}
      <section
        id="daily-activity-section"
        className="bg-white dark:bg-stone-900 rounded-2xl p-5 sm:p-6 border border-stone-200 dark:border-stone-800 shadow-xs space-y-4"
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <CheckCircleIcon className="w-5 h-5 text-stone-700 dark:text-stone-300" />
            <h2 className="text-sm sm:text-base font-black text-stone-900 dark:text-white">
              {isKannada ? 'ಇತ್ತೀಚಿನ ಕೃಷಿ ಚಟುವಟಿಕೆಗಳು' : 'Recent Farm Activity'}
            </h2>
          </div>
          {onNavigateToMemory && (
            <button
              type="button"
              id="btn-nav-memory-from-activity"
              onClick={() => onNavigateToMemory()}
              className="min-h-[44px] px-2 text-xs font-bold text-green-700 dark:text-green-400 hover:underline inline-flex items-center gap-1 cursor-pointer"
            >
              <span>{isKannada ? 'ಎಲ್ಲಾ ನೆನಪುಗಳು' : 'All Memories'}</span>
              <ChevronRightIcon className="w-3 h-3" />
            </button>
          )}
        </div>

        {recentActivity.length === 0 ? (
          <div
            id="no-recent-activity-message"
            className="p-6 text-center rounded-xl bg-stone-50 dark:bg-stone-800/40 border border-dashed border-stone-200 dark:border-stone-800 text-stone-500 dark:text-stone-400 text-xs font-medium"
          >
            {isKannada ? 'ಯಾವುದೇ ಇತ್ತೀಚಿನ ಚಟುವಟಿಕೆ ದಾಖಲಾಗಿಲ್ಲ' : 'No recent farm activity'}
          </div>
        ) : (
          <div className="space-y-2.5">
            {recentActivity.map((act) => (
              <div
                key={act.id}
                id={`activity-item-${act.id}`}
                onClick={() => onNavigateToMemory && onNavigateToMemory(act.id)}
                className={`p-3.5 rounded-xl border border-stone-200 dark:border-stone-750 bg-stone-50/50 dark:bg-stone-800/30 text-xs space-y-1.5 transition-all ${
                  onNavigateToMemory ? 'cursor-pointer hover:border-stone-300' : ''
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="space-y-0.5">
                    <p className="font-bold text-stone-900 dark:text-white text-sm">
                      {act.title}
                    </p>
                    <p className="text-stone-500 dark:text-stone-400 text-[11px]">
                      {act.crop} • {act.eventType}
                    </p>
                  </div>
                  <span className="text-[10px] text-stone-400 shrink-0 font-medium">
                    {act.createdAt?.slice(0, 10)}
                  </span>
                </div>
                {act.description && (
                  <p className="text-[11px] text-stone-600 dark:text-stone-300">
                    {act.description}
                  </p>
                )}
                {(act.actionTaken || act.treatmentUsed || act.result || act.farmerNotes) && (
                  <div className="text-[11px] text-stone-500 dark:text-stone-400 pt-1 space-y-0.5 border-t border-stone-200/50 dark:border-stone-700/50">
                    {act.actionTaken && (
                      <p>
                        <span className="font-semibold text-stone-600 dark:text-stone-300">
                          {isKannada ? 'ಕ್ರಮ:' : 'Action:'}
                        </span>{' '}
                        {act.actionTaken}
                      </p>
                    )}
                    {act.treatmentUsed && (
                      <p>
                        <span className="font-semibold text-stone-600 dark:text-stone-300">
                          {isKannada ? 'ಬಳಸಿದ ಚಿಕಿತ್ಸೆ:' : 'Treatment:'}
                        </span>{' '}
                        {act.treatmentUsed}
                      </p>
                    )}
                    {act.result && (
                      <p>
                        <span className="font-semibold text-stone-600 dark:text-stone-300">
                          {isKannada ? 'ಫಲಿತಾಂಶ:' : 'Result:'}
                        </span>{' '}
                        {act.result}
                      </p>
                    )}
                    {act.farmerNotes && (
                      <p className="italic">
                        <span className="font-semibold text-stone-600 dark:text-stone-300">
                          {isKannada ? 'ಟಿಪ್ಪಣಿ:' : 'Notes:'}
                        </span>{' '}
                        {act.farmerNotes}
                      </p>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      {/* ==================================================== */}
      {/* E. MARKET DATA SECTION                               */}
      {/* ==================================================== */}
      {data.market && (
        <section
          id="daily-market-data-section"
          className="bg-white dark:bg-stone-900 rounded-2xl p-5 sm:p-6 border border-stone-200 dark:border-stone-800 shadow-xs space-y-4"
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <BuildingStorefrontIcon className="w-5 h-5 text-stone-700 dark:text-stone-300" />
              <h2 className="text-sm sm:text-base font-black text-stone-900 dark:text-white uppercase tracking-wider">
                {isKannada ? 'ಮಾರುಕಟ್ಟೆ ಬೆಲೆ ಮಾಹಿತಿ' : 'Market Data'}
              </h2>
            </div>
            {data.market.available ? (
              <span
                id="market-data-status-badge"
                className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800"
              >
                {isKannada ? 'ಅಧಿಕೃತ ಎಪಿಎಂಸಿ ದರ' : 'Verified APMC'}
              </span>
            ) : (
              <span
                id="market-data-status-badge"
                className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-stone-100 dark:bg-stone-800 text-stone-600 dark:text-stone-400"
              >
                {isKannada ? 'ದರ ಲಭ್ಯವಿಲ್ಲ' : 'Unavailable'}
              </span>
            )}
          </div>

          {data.market.available ? (
            <div className="space-y-3 pt-1">
              <div className="bg-stone-50 dark:bg-stone-800/50 rounded-xl p-4 border border-stone-200 dark:border-stone-700/60 space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-stone-200 dark:border-stone-700 pb-3">
                  <div>
                    <span className="text-[11px] uppercase tracking-wider text-stone-500 dark:text-stone-400 font-bold block">
                      {isKannada ? 'ಬೆಳೆ' : 'Commodity'}
                    </span>
                    <span className="text-base font-extrabold text-stone-900 dark:text-white" id="market-commodity-name">
                      {isKannada && data.market.kannadaCommodity ? data.market.kannadaCommodity : data.market.commodity}
                    </span>
                    {data.market.variety && (
                      <span className="text-xs text-stone-500 dark:text-stone-400 ml-2">
                        ({data.market.variety})
                      </span>
                    )}
                  </div>
                  <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                    <div className="text-left sm:text-right">
                      <span className="text-[11px] uppercase tracking-wider text-stone-500 dark:text-stone-400 font-bold block">
                        {isKannada ? 'ಮಾರುಕಟ್ಟೆ' : 'APMC Market'}
                      </span>
                      <span className="text-sm font-bold text-stone-800 dark:text-stone-200" id="market-location-name">
                        {data.market.market}{data.market.district ? `, ${data.market.district}` : ''}
                      </span>
                    </div>
                    {onNavigateToMandi && (
                      <button
                        type="button"
                        id="btn-view-mandi"
                        onClick={onNavigateToMandi}
                        className="min-h-[44px] px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl text-xs transition-colors inline-flex items-center gap-1.5 cursor-pointer self-start sm:self-auto shadow-xs"
                      >
                        <span>{isKannada ? 'ಮಾರುಕಟ್ಟೆ ದರ ವೀಕ್ಷಿಸಿ' : 'View Mandi'}</span>
                        <ArrowRightIcon className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
                  <div className="space-y-0.5">
                    <p className="text-stone-500 dark:text-stone-400 text-[11px] font-medium">
                      {isKannada ? 'ಮಾದರಿ ಬೆಲೆ (Modal)' : 'Modal Price'}
                    </p>
                    <p className="text-base font-black text-green-700 dark:text-green-400" id="market-modal-price">
                      ₹{typeof data.market.modalPrice === 'number' ? data.market.modalPrice.toLocaleString('en-IN') : data.market.modalPrice}
                      <span className="text-xs font-normal text-stone-500 dark:text-stone-400 ml-1">
                        /{data.market.unit ? data.market.unit.replace(/^₹\//, '') : 'Quintal'}
                      </span>
                    </p>
                  </div>

                  <div className="space-y-0.5">
                    <p className="text-stone-500 dark:text-stone-400 text-[11px] font-medium">
                      {isKannada ? 'ಕನಿಷ್ಠ - ಗರಿಷ್ಠ' : 'Min - Max Price'}
                    </p>
                    <p className="text-sm font-bold text-stone-800 dark:text-stone-200" id="market-min-max-price">
                      ₹{typeof data.market.minPrice === 'number' ? data.market.minPrice.toLocaleString('en-IN') : data.market.minPrice} - ₹{typeof data.market.maxPrice === 'number' ? data.market.maxPrice.toLocaleString('en-IN') : data.market.maxPrice}
                    </p>
                  </div>

                  <div className="space-y-0.5 col-span-2 sm:col-span-1">
                    <p className="text-stone-500 dark:text-stone-400 text-[11px] font-medium">
                      {isKannada ? 'ಮಾಹಿತಿ ಮೂಲ' : 'Source & Date'}
                    </p>
                    <p className="text-xs text-stone-600 dark:text-stone-300 font-semibold truncate" id="market-source-info">
                      {data.market.source || 'data.gov.in (Agmarknet)'}{data.market.sourceDate ? ` (${data.market.sourceDate})` : ''}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <div
              id="market-price-unavailable"
              className="rounded-xl p-4 bg-stone-50 dark:bg-stone-800/40 border border-stone-200 dark:border-stone-700/60 text-xs text-stone-600 dark:text-stone-400 flex items-center gap-2.5"
            >
              <InformationCircleIcon className="w-4 h-4 text-stone-400 shrink-0" />
              <span>
                {isKannada
                  ? 'ಈ ಉತ್ಪನ್ನದ ಪ್ರಸ್ತುತ ಅಧಿಕೃತ ಎಪಿಎಂಸಿ ಮಾರುಕಟ್ಟೆ ಬೆಲೆ ಲಭ್ಯವಿಲ್ಲ.'
                  : 'Verified market price unavailable'}
              </span>
            </div>
          )}
        </section>
      )}

      {/* ==================================================== */}
      {/* SECTION 5: LATEST SOIL TEST (PHASE 8E.2)            */}
      {/* ==================================================== */}
      {data.soil && (
        <section
          id="section-soil-intelligence"
          className="bg-white dark:bg-stone-900 rounded-2xl p-5 sm:p-6 border border-stone-200 dark:border-stone-800 shadow-sm space-y-4"
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="text-base" role="img" aria-label="soil">🌱</span>
              <div>
                <h3 className="text-sm font-black uppercase tracking-wider text-stone-900 dark:text-white" id="soil-intelligence-heading">
                  {isKannada ? 'ಮಣ್ಣಿನ ಪರೀಕ್ಷೆ ವಿವರ' : 'Soil'}
                </h3>
                <p className="text-xs text-stone-500 dark:text-stone-400 font-medium">
                  {isKannada ? 'ಇತ್ತೀಚಿನ ಮಣ್ಣಿನ ಪರೀಕ್ಷಾ ವರದಿ' : 'Latest Soil Test'}
                </p>
              </div>
            </div>
            {data.soil.available ? (
              <span
                id="soil-data-status-badge"
                className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-green-50 dark:bg-green-950/60 text-green-700 dark:text-green-300 border border-green-200 dark:border-green-800"
              >
                {isKannada ? 'ವರದಿ ಲಭ್ಯವಿದೆ' : 'Interpretation available'}
              </span>
            ) : (
              <span
                id="soil-data-status-badge"
                className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-stone-100 dark:bg-stone-800 text-stone-600 dark:text-stone-400"
              >
                {isKannada ? 'ವರದಿ ಲಭ್ಯವಿಲ್ಲ' : 'Unavailable'}
              </span>
            )}
          </div>

          {data.soil.available ? (
            <div className="space-y-3 pt-1">
              <div className="bg-stone-50 dark:bg-stone-800/50 rounded-xl p-4 border border-stone-200 dark:border-stone-700/60 space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 border-b border-stone-200 dark:border-stone-700 pb-3">
                  <div>
                    <span className="text-[11px] uppercase tracking-wider text-stone-500 dark:text-stone-400 font-bold block">
                      {isKannada ? 'ಪರೀಕ್ಷಾ ದಿನಾಂಕ' : 'Test Date'}
                    </span>
                    <span className="text-sm font-extrabold text-stone-900 dark:text-white" id="soil-test-date">
                      {data.soil.testDate}
                    </span>
                    {data.soil.laboratory && (
                      <span className="text-xs text-stone-500 dark:text-stone-400 ml-2">
                        ({data.soil.laboratory})
                      </span>
                    )}
                  </div>
                  {onNavigateToSoil && (
                    <button
                      type="button"
                      id="btn-view-soil-interpretation"
                      data-testid="btn-view-soil"
                      onClick={() => onNavigateToSoil(data.soil?.soilRecordId)}
                      className="min-h-[44px] px-3.5 py-2 bg-green-600 hover:bg-green-700 text-white font-bold rounded-xl text-xs transition-colors inline-flex items-center gap-1.5 cursor-pointer self-start sm:self-auto shadow-xs"
                    >
                      <span>{isKannada ? 'ಮಣ್ಣಿನ ವಿಶ್ಲೇಷಣೆ ವೀಕ್ಷಿಸಿ' : 'View Soil Interpretation'}</span>
                      <ArrowRightIcon className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                {/* Factual evaluated parameters from existing frozen interpretation */}
                {data.soil.interpretation && data.soil.interpretation.parameters && (
                  <div className="space-y-2">
                    <p className="text-[11px] uppercase tracking-wider text-stone-500 dark:text-stone-400 font-bold">
                      {isKannada ? 'ವಿಶ್ಲೇಷಿಸಲಾದ ನಿಯತಾಂಕಗಳು' : 'Evaluated Parameters'} ({data.soil.interpretation.summary?.validInterpretations || 0}/{data.soil.interpretation.summary?.totalEvaluated || 0})
                    </p>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-xs">
                      {Object.values(data.soil.interpretation.parameters).map((param) => (
                        <div
                          key={param.parameter}
                          className="p-2.5 rounded-lg bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 space-y-1"
                        >
                          <div className="flex items-center justify-between text-[11px]">
                            <span className="font-semibold text-stone-600 dark:text-stone-300 truncate">
                              {isKannada ? param.displayName.kn : param.displayName.en}
                            </span>
                          </div>
                          <div className="flex items-baseline justify-between gap-1">
                            <span className="text-xs font-bold text-stone-900 dark:text-white">
                              {param.rawValue !== null && param.rawValue !== undefined
                                ? `${param.rawValue} ${param.unit || ''}`.trim()
                                : (isKannada ? 'ಮಾಹಿತಿಯಿಲ್ಲ' : 'Not recorded')}
                            </span>
                            <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${
                              param.safetyState === 'VALID_INTERPRETATION'
                                ? 'bg-stone-100 dark:bg-stone-800 text-stone-700 dark:text-stone-300'
                                : 'bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-400'
                            }`}>
                              {isKannada ? param.localizedStatus.kn : param.localizedStatus.en}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div
              id="soil-interpretation-unavailable"
              className="rounded-xl p-4 bg-stone-50 dark:bg-stone-800/40 border border-stone-200 dark:border-stone-700/60 text-xs text-stone-600 dark:text-stone-400 flex items-center gap-2.5"
            >
              <InformationCircleIcon className="w-4 h-4 text-stone-400 shrink-0" />
              <span>
                {isKannada
                  ? 'ದೃಢೀಕರಿಸಿದ ಮಣ್ಣಿನ ವಿಶ್ಲೇಷಣೆ ಲಭ್ಯವಿಲ್ಲ'
                  : 'Verified soil interpretation unavailable'}
              </span>
            </div>
          )}
        </section>
      )}

      {/* ==================================================== */}
      {/* 9. USEFUL FARM TOOLS (PHASE 8E.3)                    */}
      {/* Contextual navigation ONLY - Zero calculations        */}
      {/* ==================================================== */}
      <section id="useful-farm-tools-section" className="space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 bg-stone-500 rounded-full" />
            <h3 className="text-xs font-black uppercase tracking-wider text-stone-700 dark:text-stone-300">
              {isKannada ? 'ಉಪಯುಕ್ತ ಕೃಷಿ ಉಪಕರಣಗಳು' : 'Useful Farm Tools'}
            </h3>
          </div>
          <span className="text-[11px] text-stone-400 font-bold uppercase tracking-wider">
            {isKannada ? 'ಕ್ಯಾಲ್ಕುಲೇಟರ್‌ಗಳು' : 'Calculators'}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3" id="daily-tools-grid">
          {discoverableTools.map((tool) => (
            <div
              key={tool.id}
              id={`daily-tool-card-${tool.id}`}
              className="bg-white dark:bg-stone-900 rounded-2xl p-4 border border-stone-200 dark:border-stone-800 shadow-xs flex flex-col justify-between gap-3"
            >
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="text-lg shrink-0" role="img" aria-label={tool.title.en}>
                      {tool.icon}
                    </span>
                    <h4 className="text-xs font-black text-stone-900 dark:text-white">
                      {isKannada ? tool.title.kn : tool.title.en}
                    </h4>
                  </div>
                  {tool.contextualNote && (
                    <span className="text-[9px] font-bold px-2 py-0.5 rounded-full bg-stone-100 dark:bg-stone-800 text-stone-600 dark:text-stone-300 truncate max-w-[140px]">
                      {isKannada ? tool.contextualNote.kn : tool.contextualNote.en}
                    </span>
                  )}
                </div>
                <p className="text-[11px] text-stone-500 dark:text-stone-400 leading-relaxed">
                  {isKannada ? tool.description.kn : tool.description.en}
                </p>
              </div>

              <div className="pt-2 border-t border-stone-100 dark:border-stone-800 flex justify-end">
                <button
                  type="button"
                  id={`btn-open-tool-${tool.id}`}
                  onClick={() => (onNavigateToTools ? onNavigateToTools(tool.id) : undefined)}
                  className="min-h-[44px] px-4 py-2 bg-stone-100 hover:bg-stone-200 dark:bg-stone-800 dark:hover:bg-stone-700 text-stone-800 dark:text-stone-200 font-bold rounded-xl text-xs transition-colors inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <span>{isKannada ? 'ತೆರೆಯಿರಿ' : 'Open'}</span>
                  <ArrowRightIcon className="w-3.5 h-3.5 text-stone-500" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* ==================================================== */}
      {/* NAVIGATION / GURU COMPANION CALLOUT                  */}
      {/* ==================================================== */}
      {onNavigateToGuru && (
        <section
          id="guru-navigation-card"
          className="bg-stone-900 text-white rounded-2xl p-5 sm:p-6 border border-stone-800 shadow-sm flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4"
        >
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <ChatBubbleLeftRightIcon className="w-5 h-5 text-green-400" />
              <h3 className="text-sm font-bold text-white">
                {isKannada ? 'ಕೃಷಿ ಸಲಹೆಗಾರರ ಜೊತೆ ಚರ್ಚಿಸಿ' : 'Have Questions About Your Farm?'}
              </h3>
            </div>
            <p className="text-xs text-stone-300 max-w-md leading-relaxed">
              {isKannada
                ? 'ಯಾವುದೇ ಬೆಳೆ ರೋಗ ಅಥವಾ ಕೃಷಿ ಸಂದೇಹಗಳ ಬಗ್ಗೆ ಗುರು ಅವರೊಂದಿಗೆ ನೇರವಾಗಿ ಚರ್ಚಿಸಬಹುದು.'
                : 'Consult with Guru directly about any crop symptom, disease, or agricultural practice.'}
            </p>
          </div>
          <button
            type="button"
            id="btn-nav-guru-from-intelligence"
            onClick={onNavigateToGuru}
            className="min-h-[44px] px-5 py-2.5 bg-green-600 hover:bg-green-700 text-white font-bold rounded-xl text-xs transition-colors inline-flex items-center gap-2 cursor-pointer shrink-0 shadow-xs"
          >
            <span>{isKannada ? 'ಗುರುವಿನೊಂದಿಗೆ ಚರ್ಚಿಸಿ' : 'Discuss with Guru'}</span>
            <ArrowRightIcon className="w-4 h-4" />
          </button>
        </section>
      )}
    </div>
  );
};

export default DailyIntelligence;
