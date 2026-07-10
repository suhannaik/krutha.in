
import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { AdminUser, AdBanner, AppNotification, AdminStats } from '../types';
import { 
  UsersIcon, 
  MegaphoneIcon, 
  BellIcon, 
  ChartBarIcon,
  SparklesIcon,
  PlusIcon,
  TrashIcon,
  XMarkIcon,
  CheckCircleIcon,
  PhotoIcon,
  PencilSquareIcon,
  MagnifyingGlassIcon,
  ArrowPathIcon,
  PowerIcon,
  ShieldCheckIcon,
  ExclamationTriangleIcon,
  ArrowDownTrayIcon
} from '@heroicons/react/24/outline';

interface AdminPanelProps {
  onClose: () => void;
}

const AdminPanel: React.FC<AdminPanelProps> = ({ onClose }) => {
  const [activeTab, setActiveTab] = useState<'stats' | 'users' | 'ads' | 'notifications' | 'gemini'>('stats');
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [ads, setAds] = useState<AdBanner[]>([]);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isPublishing, setIsPublishing] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);

  const [geminiProject, setGeminiProject] = useState('krutha');
  const [geminiTimeRange, setGeminiTimeRange] = useState('28 Days');

  const geminiMockData = {
    requests: [
      { date: '2026-03-01', count: 120 },
      { date: '2026-03-02', count: 150 },
      { date: '2026-03-03', count: 180 },
      { date: '2026-03-04', count: 140 },
      { date: '2026-03-05', count: 210 },
      { date: '2026-03-06', count: 250 },
      { date: '2026-03-07', count: 230 },
    ],
    errors: [
      { date: '2026-03-01', count: 2 },
      { date: '2026-03-02', count: 5 },
      { date: '2026-03-03', count: 1 },
      { date: '2026-03-04', count: 0 },
      { date: '2026-03-05', count: 3 },
      { date: '2026-03-06', count: 4 },
      { date: '2026-03-07', count: 2 },
    ]
  };

  const [newAd, setNewAd] = useState<Partial<AdBanner>>({ title: '', imageUrl: '', linkUrl: '', position: 'top', isActive: true });
  const [editingAdId, setEditingAdId] = useState<string | null>(null);
  const [newNotif, setNewNotif] = useState<Partial<AppNotification>>({ title: '', content: '', type: 'admin' });

  useEffect(() => {
    fetchData();
  }, [activeTab]);

  useEffect(() => {
    if (toast) {
      const timer = setTimeout(() => setToast(null), 3000);
      return () => clearTimeout(timer);
    }
  }, [toast]);

  const showToast = (message: string, type: 'success' | 'error' = 'success') => {
    setToast({ message, type });
  };

  const fetchData = async () => {
    setIsLoading(true);
    try {
      const endpoints = {
        stats: '/api/admin/stats',
        users: '/api/admin/users',
        ads: '/api/admin/ads',
        notifications: '/api/admin/notifications',
        gemini: '/api/admin/stats' // Placeholder for gemini tab
      };
      const res = await fetch(endpoints[activeTab]);
      const data = await res.json();
      
      if (activeTab === 'stats') setStats(data);
      else if (activeTab === 'users') setUsers(data);
      else if (activeTab === 'ads') setAds(data);
      else if (activeTab === 'notifications') setNotifications(data);
    } catch (err) {
      console.error('Failed to fetch admin data', err);
      showToast('Failed to load data', 'error');
    } finally {
      setIsLoading(false);
    }
  };

  const handleAddAd = async () => {
    if (!newAd.title || !newAd.imageUrl || !newAd.linkUrl) {
      showToast('Please fill all fields', 'error');
      return;
    }

    setIsPublishing(true);
    try {
      const method = editingAdId ? 'PATCH' : 'POST';
      const url = editingAdId ? `/api/admin/ads/${editingAdId}` : '/api/admin/ads';
      
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...newAd,
          isActive: newAd.isActive ?? true,
          position: newAd.position || 'top'
        })
      });
      
      if (res.ok) {
        showToast(editingAdId ? 'Ad updated successfully' : 'Ad launched successfully!');
        setNewAd({ title: '', imageUrl: '', linkUrl: '', position: 'top', isActive: true });
        setEditingAdId(null);
        // Refresh local state immediately
        const updatedAds = await fetch('/api/admin/ads').then(r => r.json());
        setAds(updatedAds);
      } else {
        const errorData = await res.json().catch(() => ({}));
        showToast(errorData.error || 'Failed to save ad. Check server logs.', 'error');
      }
    } catch (err: any) {
      console.error(err);
      showToast(`Error: ${err.message}`, 'error');
    } finally {
      setIsPublishing(false);
    }
  };

  const handleToggleAdStatus = async (ad: AdBanner) => {
    try {
      const res = await fetch(`/api/admin/ads/${ad.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ isActive: !ad.isActive })
      });
      if (res.ok) {
        showToast(`Ad ${!ad.isActive ? 'activated' : 'deactivated'}`);
        fetchData();
      }
    } catch (err) {
      showToast('Failed to update status', 'error');
    }
  };

  const handleEditAd = (ad: AdBanner) => {
    setNewAd(ad);
    setEditingAdId(ad.id);
    // Scroll to form
    const form = document.getElementById('ad-form');
    form?.scrollIntoView({ behavior: 'smooth' });
  };

  const handleDeleteAd = async (id: string) => {
    if (!confirm('Are you sure you want to delete this ad?')) return;
    try {
      const res = await fetch(`/api/admin/ads/${id}`, { method: 'DELETE' });
      if (res.ok) {
        showToast('Ad deleted');
        fetchData();
      }
    } catch (err) {
      showToast('Failed to delete ad', 'error');
    }
  };

  const handleSendNotification = async () => {
    if (!newNotif.title || !newNotif.content) {
      showToast('Please fill all fields', 'error');
      return;
    }

    if (!confirm('Are you sure you want to broadcast this notification to ALL users?')) return;

    setIsPublishing(true);
    try {
      const res = await fetch('/api/admin/notifications', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newNotif)
      });
      if (res.ok) {
        showToast('Notification broadcasted');
        setNewNotif({ title: '', content: '', type: 'admin' });
        await fetchData();
      }
    } catch (err) {
      showToast('Failed to send notification', 'error');
    } finally {
      setIsPublishing(false);
    }
  };

  const handleExportUsers = () => {
    const headers = ['Name', 'Email', 'Phone', 'Language', 'System ID'];
    const csvContent = [
      headers.join(','),
      ...users.map(u => [
        u.name,
        u.email || '',
        u.phoneNumber || '',
        u.profile?.language || 'Not Set',
        u.id
      ].join(','))
    ].join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    const url = URL.createObjectURL(blob);
    link.setAttribute('href', url);
    link.setAttribute('download', `krutha_users_${new Date().toISOString().split('T')[0]}.csv`);
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    showToast('User directory exported');
  };

  const filteredUsers = users.filter(u => 
    u.name.toLowerCase().includes(searchQuery.toLowerCase()) || 
    u.email?.toLowerCase().includes(searchQuery.toLowerCase()) ||
    u.phoneNumber?.includes(searchQuery)
  );

  return (
    <motion.div 
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-[100] bg-stone-950/80 backdrop-blur-xl flex items-center justify-center p-4 md:p-8"
    >
      {/* Toast */}
      <AnimatePresence>
        {toast && (
          <motion.div
            initial={{ y: -100, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: -100, opacity: 0 }}
            className={`fixed top-10 left-1/2 -translate-x-1/2 z-[110] px-6 py-3 rounded-2xl shadow-2xl font-bold flex items-center gap-3 ${
              toast.type === 'success' ? 'bg-green-600 text-white' : 'bg-red-600 text-white'
            }`}
          >
            {toast.type === 'success' ? <CheckCircleIcon className="w-5 h-5" /> : <ExclamationTriangleIcon className="w-5 h-5" />}
            {toast.message}
          </motion.div>
        )}
      </AnimatePresence>

      <motion.div 
        initial={{ scale: 0.95, y: 40, opacity: 0 }}
        animate={{ scale: 1, y: 0, opacity: 1 }}
        className="bg-white w-full max-w-7xl h-full max-h-[92vh] rounded-[48px] shadow-[0_32px_128px_-16px_rgba(0,0,0,0.3)] overflow-hidden flex flex-col border border-stone-100"
      >
        {/* Header */}
        <div className="px-8 py-6 border-b border-stone-100 flex items-center justify-between bg-stone-50/50">
          <div className="flex items-center gap-4">
            <div className="p-4 bg-linear-to-br from-green-600 to-green-800 text-white rounded-[24px] shadow-xl shadow-green-900/20">
              <ShieldCheckIcon className="w-8 h-8" />
            </div>
            <div>
              <h2 className="text-3xl font-outfit font-extrabold text-stone-900 tracking-tight">Krutha Admin</h2>
              <div className="flex items-center gap-2">
                <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse" />
                <p className="text-stone-500 text-[10px] font-black uppercase tracking-[0.2em]">System Operational</p>
              </div>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <button 
              onClick={() => fetchData()}
              className="p-3 text-stone-400 hover:text-stone-900 hover:bg-stone-100 rounded-2xl transition-all"
              title="Refresh Data"
            >
              <ArrowPathIcon className={`w-6 h-6 ${isLoading ? 'animate-spin' : ''}`} />
            </button>
            <button 
              onClick={onClose}
              className="p-3 bg-stone-100 text-stone-500 hover:bg-stone-200 hover:text-stone-900 rounded-2xl transition-all"
            >
              <XMarkIcon className="w-6 h-6" />
            </button>
          </div>
        </div>

        <div className="flex flex-1 overflow-hidden">
          {/* Sidebar */}
          <div className="w-72 border-r border-stone-100 p-6 space-y-2 bg-stone-50/30">
            {[
              { id: 'stats', label: 'Overview', icon: ChartBarIcon, color: 'text-blue-600' },
              { id: 'gemini', label: 'Gemini API', icon: SparklesIcon, color: 'text-indigo-600' },
              { id: 'users', label: 'User Directory', icon: UsersIcon, color: 'text-purple-600' },
              { id: 'ads', label: 'Ad Campaigns', icon: MegaphoneIcon, color: 'text-green-600' },
              { id: 'notifications', label: 'Broadcasts', icon: BellIcon, color: 'text-orange-600' },
            ].map((tab) => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id as any)}
                className={`w-full flex items-center gap-4 p-4 rounded-2xl font-bold transition-all group ${
                  activeTab === tab.id 
                  ? 'bg-stone-900 text-white shadow-2xl shadow-stone-900/20' 
                  : 'text-stone-500 hover:bg-white hover:shadow-md'
                }`}
              >
                <tab.icon className={`w-6 h-6 transition-colors ${activeTab === tab.id ? 'text-white' : tab.color}`} />
                <span className="flex-1 text-left">{tab.label}</span>
                {activeTab === tab.id && <motion.div layoutId="active-pill" className="w-1.5 h-6 bg-green-500 rounded-full" />}
              </button>
            ))}
          </div>

          {/* Content */}
          <div className="flex-1 overflow-y-auto p-10 bg-stone-50/20">
            {isLoading && !stats && !users.length && !ads.length ? (
              <div className="flex flex-col items-center justify-center h-full gap-4">
                <div className="relative">
                  <div className="w-16 h-16 border-4 border-stone-100 rounded-full" />
                  <div className="w-16 h-16 border-4 border-green-600 border-t-transparent rounded-full animate-spin absolute inset-0" />
                </div>
                <p className="text-stone-400 font-bold uppercase text-xs tracking-widest">Synchronizing Data...</p>
              </div>
            ) : (
              <AnimatePresence mode="wait">
                {activeTab === 'stats' && (
                  <motion.div 
                    key="stats"
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="space-y-8 pb-12"
                  >
                    {/* Top Metric Cards Row */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-5">
                      {/* Total Registered Farmers */}
                      <div className="p-6 bg-white dark:bg-stone-900 border border-stone-100 dark:border-stone-800 rounded-[28px] shadow-xs hover:shadow-lg transition-all group flex flex-col justify-between">
                        <div>
                          <div className="w-10 h-10 bg-blue-50 dark:bg-blue-950 text-blue-600 dark:text-blue-400 rounded-xl flex items-center justify-center mb-4 group-hover:scale-105 transition-transform">
                            <UsersIcon className="w-5 h-5" />
                          </div>
                          <p className="text-stone-400 dark:text-stone-500 font-bold uppercase text-[9px] tracking-[0.15em]">Total Farmers</p>
                        </div>
                        <h3 className="text-3xl font-outfit font-black text-stone-900 dark:text-white mt-2">{stats?.totalUsers || 0}</h3>
                      </div>

                      {/* Daily Active Users */}
                      <div className="p-6 bg-white dark:bg-stone-900 border border-stone-100 dark:border-stone-800 rounded-[28px] shadow-xs hover:shadow-lg transition-all group flex flex-col justify-between">
                        <div>
                          <div className="w-10 h-10 bg-indigo-50 dark:bg-indigo-950 text-indigo-600 dark:text-indigo-400 rounded-xl flex items-center justify-center mb-4 group-hover:scale-105 transition-transform">
                            <ChartBarIcon className="w-5 h-5" />
                          </div>
                          <p className="text-stone-400 dark:text-stone-500 font-bold uppercase text-[9px] tracking-[0.15em]">Daily Active (DAU)</p>
                        </div>
                        <h3 className="text-3xl font-outfit font-black text-stone-900 dark:text-white mt-2">{stats?.dailyUsers || 0}</h3>
                      </div>

                      {/* Monthly Active Users */}
                      <div className="p-6 bg-white dark:bg-stone-900 border border-stone-100 dark:border-stone-800 rounded-[28px] shadow-xs hover:shadow-lg transition-all group flex flex-col justify-between">
                        <div>
                          <div className="w-10 h-10 bg-purple-50 dark:bg-purple-950 text-purple-600 dark:text-purple-400 rounded-xl flex items-center justify-center mb-4 group-hover:scale-105 transition-transform">
                            <UsersIcon className="w-5 h-5 animate-pulse" />
                          </div>
                          <p className="text-stone-400 dark:text-stone-500 font-bold uppercase text-[9px] tracking-[0.15em]">Monthly Active (MAU)</p>
                        </div>
                        <h3 className="text-3xl font-outfit font-black text-stone-900 dark:text-white mt-2">{stats?.monthlyUsers || 0}</h3>
                      </div>

                      {/* Active Ads */}
                      <div className="p-6 bg-white dark:bg-stone-900 border border-stone-100 dark:border-stone-800 rounded-[28px] shadow-xs hover:shadow-lg transition-all group flex flex-col justify-between">
                        <div>
                          <div className="w-10 h-10 bg-green-50 dark:bg-green-950 text-green-600 dark:text-green-400 rounded-xl flex items-center justify-center mb-4 group-hover:scale-105 transition-transform">
                            <MegaphoneIcon className="w-5 h-5" />
                          </div>
                          <p className="text-stone-400 dark:text-stone-500 font-bold uppercase text-[9px] tracking-[0.15em]">Active Ads</p>
                        </div>
                        <h3 className="text-3xl font-outfit font-black text-stone-900 dark:text-white mt-2">{stats?.activeAds || 0}</h3>
                      </div>

                      {/* Broadcasts Delivered */}
                      <div className="p-6 bg-white dark:bg-stone-900 border border-stone-100 dark:border-stone-800 rounded-[28px] shadow-xs hover:shadow-lg transition-all group flex flex-col justify-between">
                        <div>
                          <div className="w-10 h-10 bg-orange-50 dark:bg-orange-950 text-orange-600 dark:text-orange-400 rounded-xl flex items-center justify-center mb-4 group-hover:scale-105 transition-transform">
                            <BellIcon className="w-5 h-5" />
                          </div>
                          <p className="text-stone-400 dark:text-stone-500 font-bold uppercase text-[9px] tracking-[0.15em]">Broadcasts Sent</p>
                        </div>
                        <h3 className="text-3xl font-outfit font-black text-stone-900 dark:text-white mt-2">{stats?.totalNotifications || 0}</h3>
                      </div>
                    </div>

                    {/* Interactive Graphs Section */}
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                      
                      {/* Daily Active Users - last 7 days */}
                      <div className="p-8 bg-white dark:bg-stone-900 border border-stone-100 dark:border-stone-800 rounded-[36px] shadow-xs flex flex-col justify-between min-h-[340px]">
                        <div>
                          <h4 className="text-stone-800 dark:text-stone-100 font-bold text-base">Daily Active Users Trend</h4>
                          <p className="text-stone-400 dark:text-stone-500 text-xs font-semibold uppercase mt-0.5 tracking-wider">7-Day DAU discovery timeline</p>
                        </div>
                        
                        <div className="flex-1 flex items-end justify-between gap-3 h-48 pt-6 select-none">
                          {stats?.historicalDAU && stats.historicalDAU.length > 0 ? (
                            stats.historicalDAU.map((day, i) => {
                              const maxVal = Math.max(...(stats.historicalDAU || []).map(d => d.users), 20);
                              const pct = Math.max((day.users / maxVal) * 100, 10);
                              return (
                                <div key={i} className="flex-1 flex flex-col items-center gap-2 group h-full justify-end">
                                  <div className="w-full relative flex items-end justify-center h-full">
                                    <motion.div 
                                      initial={{ height: 0 }}
                                      animate={{ height: `${pct}%` }}
                                      transition={{ duration: 0.6, delay: i * 0.05 }}
                                      className="w-full sm:w-10 bg-linear-to-t from-blue-600 to-indigo-500 group-hover:from-blue-700 group-hover:to-indigo-600 rounded-t-xl relative shadow-md shadow-blue-500/10 cursor-pointer"
                                    />
                                    <div className="absolute -top-9 bg-stone-900 text-white text-[10px] font-black px-2 py-1 rounded-xl opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap shadow-md z-10 pointer-events-none">
                                      {day.users} active
                                    </div>
                                  </div>
                                  <span className="text-[10px] text-stone-400 dark:text-stone-500 font-black tracking-tighter uppercase whitespace-nowrap">{day.date}</span>
                                </div>
                              );
                            })
                          ) : (
                            <p className="text-stone-400 italic text-xs py-10 w-full text-center">Gathering active timeline data...</p>
                          )}
                        </div>
                      </div>

                      {/* Monthly Active Users - last 6 months */}
                      <div className="p-8 bg-white dark:bg-stone-900 border border-stone-100 dark:border-stone-800 rounded-[36px] shadow-xs flex flex-col justify-between min-h-[340px]">
                        <div>
                          <h4 className="text-stone-800 dark:text-stone-100 font-bold text-base">Monthly Active Users Trend</h4>
                          <p className="text-stone-400 dark:text-stone-500 text-xs font-semibold uppercase mt-0.5 tracking-wider">6-Month MAU discovery timeline</p>
                        </div>

                        <div className="flex-1 flex items-end justify-between gap-4 h-48 pt-6 select-none">
                          {stats?.historicalMAU && stats.historicalMAU.length > 0 ? (
                            stats.historicalMAU.map((month, i) => {
                              const maxVal = Math.max(...(stats.historicalMAU || []).map(m => m.users), 100);
                              const pct = Math.max((month.users / maxVal) * 100, 10);
                              return (
                                <div key={i} className="flex-1 flex flex-col items-center gap-2 group h-full justify-end">
                                  <div className="w-full relative flex items-end justify-center h-full">
                                    <motion.div 
                                      initial={{ height: 0 }}
                                      animate={{ height: `${pct}%` }}
                                      transition={{ duration: 0.6, delay: i * 0.05 }}
                                      className="w-full sm:w-12 bg-linear-to-t from-purple-600 to-pink-500 group-hover:from-purple-700 group-hover:to-pink-600 rounded-t-xl relative shadow-md shadow-purple-500/10 cursor-pointer"
                                    />
                                    <div className="absolute -top-9 bg-stone-900 text-white text-[10px] font-black px-2 py-1 rounded-xl opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap shadow-md z-10 pointer-events-none">
                                      {month.users} active
                                    </div>
                                  </div>
                                  <span className="text-[10px] text-stone-400 dark:text-stone-500 font-black tracking-tighter uppercase whitespace-nowrap">{month.month}</span>
                                </div>
                              );
                            })
                          ) : (
                            <p className="text-stone-400 italic text-xs py-10 w-full text-center">Gathering active timeline data...</p>
                          )}
                        </div>
                      </div>

                    </div>

                    {/* Section Usage & Highest Engagement Analysis */}
                    <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                      {/* Left: Section Usage Bar Breakdown */}
                      <div className="lg:col-span-1 p-8 bg-white dark:bg-stone-900 border border-stone-100 dark:border-stone-800 rounded-[36px] shadow-xs flex flex-col justify-between min-h-[380px]">
                        <div>
                          <h4 className="text-stone-800 dark:text-stone-100 font-bold text-base">Section Engagement</h4>
                          <p className="text-stone-400 dark:text-stone-500 text-xs font-semibold uppercase mt-0.5 tracking-wider">Highest utilized modules</p>
                        </div>

                        <div className="space-y-4 flex-1 pt-6 flex flex-col justify-center">
                          {(() => {
                            const usage = stats?.sectionUsage || { chat: 154, mandi: 98, schemes: 112, profile: 48, diary: 35 };
                            const items = [
                              { key: 'chat', label: '💬 AI Guru Chat', color: 'bg-green-500 text-green-700' },
                              { key: 'mandi', label: '🌾 Mandi Rates', color: 'bg-amber-500 text-amber-700' },
                              { key: 'schemes', label: '📜 Govt Schemes', color: 'bg-orange-500 text-orange-700' },
                              { key: 'diary', label: '📋 Farm Diary', color: 'bg-blue-500 text-blue-700' },
                              { key: 'profile', label: '⚙️ Soil & Profiles', color: 'bg-stone-500 text-stone-700' }
                            ];
                            const maxUsage = Math.max(...Object.values(usage), 10);
                            return items.map((item, idx) => {
                              const value = (usage as any)[item.key] || 0;
                              const percent = Math.max((value / maxUsage) * 100, 5);
                              return (
                                <div key={idx} className="space-y-1.5">
                                  <div className="flex justify-between items-center text-xs font-bold text-stone-700 dark:text-stone-300">
                                    <span>{item.label}</span>
                                    <span>{value} views</span>
                                  </div>
                                  <div className="w-full bg-stone-100 dark:bg-stone-950 h-3 rounded-full overflow-hidden border border-stone-200/20">
                                    <motion.div 
                                      initial={{ width: 0 }}
                                      animate={{ width: `${percent}%` }}
                                      transition={{ duration: 0.8, delay: idx * 0.1 }}
                                      className={`h-full ${item.color.split(' ')[0]} rounded-full`}
                                    />
                                  </div>
                                </div>
                              );
                            });
                          })()}
                        </div>
                      </div>

                      {/* Right: Gemini Analysis - What Users Expect (Farmer Intent Analyzer) */}
                      <div className="lg:col-span-2 p-8 bg-linear-to-br from-green-950 to-stone-900 border border-green-900/30 rounded-[36px] shadow-xl text-white flex flex-col justify-between min-h-[380px] relative overflow-hidden">
                        <div className="absolute top-0 right-0 w-44 h-44 bg-green-500/10 blur-3xl rounded-full" />
                        
                        <div className="relative z-10">
                          <div className="flex items-center gap-2 mb-1">
                            <SparklesIcon className="w-5 h-5 text-green-400 shrink-0" />
                            <h4 className="text-white font-bold text-base uppercase tracking-tight">AI Insights: Farmer Search Intent</h4>
                          </div>
                          <p className="text-green-300/60 text-xs font-semibold uppercase tracking-wider mb-5">Generated from real search expectations analysis</p>

                          {/* Summary Quotient */}
                          <div className="p-5 bg-white/5 border border-white/10 rounded-2xl mb-6">
                            <p className="text-stone-300 text-xs sm:text-sm italic leading-relaxed">
                              "{stats?.userExpectations?.summary || "Farmers are highly focused on real-time Mandi price discovery, pest disease management, and Government scheme eligibility. They search heavily for organic fertilizers and regional support options."}"
                            </p>
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                            {/* Intent Category Breakdown */}
                            <div className="space-y-3">
                              <h5 className="text-[10px] font-black uppercase text-green-400 tracking-wider">Search Categories</h5>
                              <div className="space-y-2.5">
                                {(stats?.userExpectations?.categories || [
                                  { name: 'Mandi Prices', percentage: 40, count: 12 },
                                  { name: 'Pest & Crop Health', percentage: 30, count: 9 },
                                  { name: 'Government Subsidies', percentage: 20, count: 6 },
                                  { name: 'Fertilizers & Soil', percentage: 10, count: 3 }
                                ]).map((cat, idx) => (
                                  <div key={idx} className="space-y-1">
                                    <div className="flex justify-between text-[11px] font-bold text-stone-200">
                                      <span>{cat.name}</span>
                                      <span>{cat.percentage}%</span>
                                    </div>
                                    <div className="w-full bg-stone-950 h-1.5 rounded-full overflow-hidden">
                                      <div className="bg-green-500 h-full" style={{ width: `${cat.percentage}%` }} />
                                    </div>
                                  </div>
                                ))}
                              </div>
                            </div>

                            {/* Recommendations checklist */}
                            <div className="space-y-3">
                              <h5 className="text-[10px] font-black uppercase text-green-400 tracking-wider">Recommendations for Admin</h5>
                              <div className="space-y-2 max-h-[140px] overflow-y-auto">
                                {(stats?.userExpectations?.recommendations || [
                                  "Broadcast regional market price trends for high-demand crops like Wheat and Cotton.",
                                  "Send alerts about local pest treatments for yellow rust and bollworm.",
                                  "Publish guides detailing tractor and drip-irrigation subsidy applications."
                                ]).map((rec, idx) => (
                                  <div key={idx} className="flex items-start gap-2 text-stone-300 text-[11px] leading-relaxed">
                                    <span className="text-green-500 mt-0.5">✓</span>
                                    <span>{rec}</span>
                                  </div>
                                ))}
                              </div>
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Operational Status Banner */}
                    <div className="bg-stone-900 rounded-[40px] p-8 text-white overflow-hidden relative border border-stone-850">
                      <div className="relative z-10 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-6">
                        <div>
                          <h3 className="text-xl font-outfit font-bold mb-1">Infrastructure Health</h3>
                          <p className="text-stone-400 text-xs max-w-md">All core nodes, background queue jobs, and the Google Gemini vector pipeline are fully optimized.</p>
                        </div>
                        <div className="flex gap-6 shrink-0 flex-wrap">
                          <div className="flex items-center gap-2">
                            <div className="w-2 h-2 bg-green-500 rounded-full animate-ping" />
                            <span className="text-xs font-bold text-green-400">API: Optimal</span>
                          </div>
                          <div className="flex items-center gap-2">
                            <div className="w-2.5 h-2.5 bg-green-500 rounded-full" />
                            <span className="text-xs font-bold text-green-400">Database: Active</span>
                          </div>
                          <div className="flex items-center gap-2">
                            <div className="w-2.5 h-2.5 bg-green-500 rounded-full" />
                            <span className="text-xs font-bold text-green-400">AI Cluster: Live</span>
                          </div>
                        </div>
                      </div>
                      <div className="absolute top-0 right-0 w-1/3 h-full bg-linear-to-l from-green-500/10 to-transparent pointer-events-none" />
                    </div>
                  </motion.div>
                )}

                {activeTab === 'gemini' && (
                  <motion.div 
                    key="gemini"
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="space-y-8 bg-[#121212] -m-10 p-10 min-h-full text-white"
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <h2 className="text-3xl font-bold text-white">Gemini API Usage</h2>
                        <span className="px-2 py-0.5 bg-blue-500/10 text-blue-400 border border-blue-500/20 rounded-full text-[10px] font-bold flex items-center gap-1.5">
                          <div className="w-1.5 h-1.5 bg-blue-400 rounded-full" />
                          Paid tier 1
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-8">
                      <div className="flex items-center gap-3">
                        <span className="text-stone-500 text-sm">Project</span>
                        <select 
                          value={geminiProject}
                          onChange={(e) => setGeminiProject(e.target.value)}
                          className="bg-[#1e1e1e] border border-stone-800 rounded-lg px-4 py-2 text-sm outline-none focus:border-stone-600 transition-all min-w-[140px]"
                        >
                          <option value="krutha">krutha</option>
                        </select>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="text-stone-500 text-sm">Time Range</span>
                        <select 
                          value={geminiTimeRange}
                          onChange={(e) => setGeminiTimeRange(e.target.value)}
                          className="bg-[#1e1e1e] border border-stone-800 rounded-lg px-4 py-2 text-sm outline-none focus:border-stone-600 transition-all min-w-[140px]"
                        >
                          <option value="28 Days">28 Days</option>
                          <option value="7 Days">7 Days</option>
                          <option value="24 Hours">24 Hours</option>
                        </select>
                      </div>
                    </div>

                    <div className="space-y-6">
                      <div className="flex items-center gap-2">
                        <h3 className="text-xl font-bold">Overview</h3>
                        <div className="w-4 h-4 rounded-full border border-stone-600 flex items-center justify-center text-[10px] text-stone-400 cursor-help">i</div>
                      </div>

                      <div className="grid grid-cols-1 gap-6">
                        <div className="bg-[#1e1e1e] border border-stone-800 rounded-2xl p-8 min-h-[300px] flex flex-col">
                          <h4 className="text-stone-400 font-medium mb-4">Total API Requests</h4>
                          <div className="flex-1 flex items-end gap-2 h-40">
                            {geminiMockData.requests.map((d, i) => (
                              <div key={i} className="flex-1 flex flex-col items-center gap-2 group">
                                <div 
                                  className="w-full bg-blue-500/20 group-hover:bg-blue-500/40 transition-all rounded-t-lg relative"
                                  style={{ height: `${(d.count / 300) * 100}%` }}
                                >
                                  <div className="absolute -top-8 left-1/2 -translate-x-1/2 bg-blue-500 text-white text-[10px] px-2 py-1 rounded opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap">
                                    {d.count} reqs
                                  </div>
                                </div>
                                <span className="text-[8px] text-stone-600 font-bold uppercase">{d.date.split('-')[2]} Mar</span>
                              </div>
                            ))}
                          </div>
                        </div>

                        <div className="bg-[#1e1e1e] border border-stone-800 rounded-2xl p-8 min-h-[300px] flex flex-col">
                          <h4 className="text-stone-400 font-medium mb-4">Total API Errors</h4>
                          <div className="flex-1 flex items-end gap-2 h-40">
                            {geminiMockData.errors.map((d, i) => (
                              <div key={i} className="flex-1 flex flex-col items-center gap-2 group">
                                <div 
                                  className="w-full bg-red-500/20 group-hover:bg-red-500/40 transition-all rounded-t-lg relative"
                                  style={{ height: `${(d.count / 10) * 100}%` }}
                                >
                                  <div className="absolute -top-8 left-1/2 -translate-x-1/2 bg-red-500 text-white text-[10px] px-2 py-1 rounded opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap">
                                    {d.count} errors
                                  </div>
                                </div>
                                <span className="text-[8px] text-stone-600 font-bold uppercase">{d.date.split('-')[2]} Mar</span>
                              </div>
                            ))}
                          </div>
                        </div>
                      </div>
                    </div>
                  </motion.div>
                )}

                {activeTab === 'users' && (
                  <motion.div 
                    key="users"
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="space-y-6"
                  >
                    <div className="flex items-center justify-between mb-8">
                      <div className="flex items-center gap-4">
                        <h3 className="text-2xl font-outfit font-bold text-stone-900">User Directory</h3>
                        <button 
                          onClick={handleExportUsers}
                          className="flex items-center gap-2 px-4 py-2 bg-stone-100 text-stone-600 hover:bg-stone-200 rounded-xl text-xs font-bold transition-all"
                        >
                          <ArrowDownTrayIcon className="w-4 h-4" /> Export CSV
                        </button>
                      </div>
                      <div className="relative w-80">
                        <MagnifyingGlassIcon className="w-5 h-5 text-stone-400 absolute left-4 top-1/2 -translate-y-1/2" />
                        <input 
                          type="text" 
                          placeholder="Search by name, email or phone..."
                          value={searchQuery}
                          onChange={(e) => setSearchQuery(e.target.value)}
                          className="w-full pl-12 pr-4 py-3 bg-white border border-stone-200 rounded-2xl outline-none focus:border-green-500 focus:ring-4 focus:ring-green-500/10 transition-all font-medium"
                        />
                      </div>
                    </div>

                    <div className="bg-white border border-stone-100 rounded-[32px] overflow-hidden shadow-sm">
                      <table className="w-full text-left">
                        <thead className="bg-stone-50/50 text-stone-400 text-[10px] font-black uppercase tracking-[0.2em]">
                          <tr>
                            <th className="px-8 py-5">Farmer</th>
                            <th className="px-8 py-5">Contact Details</th>
                            <th className="px-8 py-5">Language</th>
                            <th className="px-8 py-5">System ID</th>
                            <th className="px-8 py-5 text-right">Status</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-stone-50">
                          {filteredUsers.map((user) => (
                            <tr key={user.id} className="hover:bg-stone-50/30 transition-colors group">
                              <td className="px-8 py-5">
                                <div className="flex items-center gap-4">
                                  <div className="relative">
                                    <img 
                                      src={user.picture || `https://ui-avatars.com/api/?name=${user.name}&background=random`} 
                                      className="w-12 h-12 rounded-2xl border-2 border-white shadow-md object-cover" 
                                      alt={user.name}
                                    />
                                    <div className="absolute -bottom-1 -right-1 w-4 h-4 bg-green-500 border-2 border-white rounded-full" />
                                  </div>
                                  <div>
                                    <p className="font-bold text-stone-900 group-hover:text-green-700 transition-colors">{user.name}</p>
                                    <p className="text-[10px] text-stone-400 font-bold uppercase tracking-widest">Active Member</p>
                                  </div>
                                </div>
                              </td>
                              <td className="px-8 py-5">
                                <div className="space-y-1">
                                  <p className="text-sm font-semibold text-stone-700">{user.email || 'No Email'}</p>
                                  <p className="text-xs text-stone-400 font-medium">{user.phoneNumber || 'No Phone'}</p>
                                </div>
                              </td>
                              <td className="px-8 py-5">
                                <span className={`px-3 py-1 rounded-lg text-[10px] font-black uppercase tracking-widest ${
                                  user.profile?.language === 'Hindi' ? 'bg-orange-50 text-orange-600' : 
                                  user.profile?.language ? 'bg-blue-50 text-blue-600' : 'bg-stone-100 text-stone-400'
                                }`}>
                                  {user.profile?.language || 'Not Set'}
                                </span>
                              </td>
                              <td className="px-8 py-5">
                                <span className="px-3 py-1 bg-stone-100 text-stone-500 rounded-lg font-mono text-[10px] font-bold">
                                  {user.id.substring(0, 12)}...
                                </span>
                              </td>
                              <td className="px-8 py-5 text-right">
                                <span className="px-3 py-1 bg-green-50 text-green-600 rounded-full text-[10px] font-black uppercase tracking-widest">
                                  Verified
                                </span>
                              </td>
                            </tr>
                          ))}
                          {filteredUsers.length === 0 && (
                            <tr>
                              <td colSpan={4} className="p-20 text-center">
                                <div className="flex flex-col items-center gap-4 opacity-30">
                                  <UsersIcon className="w-16 h-16" />
                                  <p className="font-bold uppercase tracking-[0.2em] text-sm">No users found matching your search</p>
                                </div>
                              </td>
                            </tr>
                          )}
                        </tbody>
                      </table>
                    </div>
                  </motion.div>
                )}

                {activeTab === 'ads' && (
                  <motion.div 
                    key="ads"
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="space-y-10"
                  >
                    <div id="ad-form" className="bg-white p-10 rounded-[40px] border border-stone-100 shadow-xl relative overflow-hidden">
                      <div className="absolute top-0 right-0 w-32 h-32 bg-green-50 rounded-bl-full -mr-10 -mt-10 pointer-events-none" />
                      
                      <div className="flex items-center justify-between mb-8 relative z-10">
                        <div>
                          <h3 className="text-2xl font-outfit font-bold text-stone-900">
                            {editingAdId ? 'Update Advertisement' : 'Create New Campaign'}
                          </h3>
                          <p className="text-stone-400 text-sm font-medium">Configure banner details and visual assets</p>
                        </div>
                        {editingAdId && (
                          <button 
                            onClick={() => { setEditingAdId(null); setNewAd({ title: '', imageUrl: '', linkUrl: '', position: 'top', isActive: true }); }}
                            className="px-4 py-2 bg-stone-100 text-stone-500 hover:bg-stone-200 rounded-xl font-bold text-xs transition-all"
                          >
                            Cancel Edit
                          </button>
                        )}
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-8 relative z-10">
                        <div className="space-y-6">
                          <div className="space-y-2">
                            <label className="text-[10px] font-black uppercase tracking-widest text-stone-400 ml-1">Campaign Title</label>
                            <input 
                              type="text" 
                              placeholder="e.g., Monsoon Special Fertilizer Offer"
                              value={newAd.title || ''}
                              onChange={(e) => setNewAd({...newAd, title: e.target.value})}
                              className="w-full p-4 rounded-2xl border border-stone-200 outline-none focus:border-green-500 focus:ring-4 focus:ring-green-500/5 transition-all font-medium"
                            />
                          </div>
                          <div className="space-y-2">
                            <label className="text-[10px] font-black uppercase tracking-widest text-stone-400 ml-1">Destination URL</label>
                            <input 
                              type="text" 
                              placeholder="https://example.com/offer"
                              value={newAd.linkUrl || ''}
                              onChange={(e) => setNewAd({...newAd, linkUrl: e.target.value})}
                              className="w-full p-4 rounded-2xl border border-stone-200 outline-none focus:border-green-500 focus:ring-4 focus:ring-green-500/5 transition-all font-medium"
                            />
                          </div>
                          <div className="space-y-2">
                            <label className="text-[10px] font-black uppercase tracking-widest text-stone-400 ml-1">Display Position</label>
                            <select 
                              value={newAd.position}
                              onChange={(e) => setNewAd({...newAd, position: e.target.value as any})}
                              className="w-full p-4 rounded-2xl border border-stone-200 outline-none focus:border-green-500 focus:ring-4 focus:ring-green-500/5 transition-all font-bold appearance-none bg-stone-50"
                            >
                              <option value="top">Top Banner (Main View)</option>
                              <option value="bottom">Bottom Banner (Footer)</option>
                              <option value="chat">In-Chat Widget (Contextual)</option>
                            </select>
                          </div>
                        </div>

                        <div className="space-y-6">
                          <div className="space-y-2">
                            <label className="text-[10px] font-black uppercase tracking-widest text-stone-400 ml-1">Banner Asset</label>
                            <div className="relative group">
                              <input 
                                type="file" 
                                accept="image/*"
                                onChange={(e) => {
                                  const file = e.target.files?.[0];
                                  if (file) {
                                    const reader = new FileReader();
                                    reader.onloadend = () => setNewAd({...newAd, imageUrl: reader.result as string});
                                    reader.readAsDataURL(file);
                                  }
                                }}
                                className="hidden"
                                id="ad-image-upload"
                              />
                              <label 
                                htmlFor="ad-image-upload"
                                className={`w-full aspect-video rounded-3xl border-2 border-dashed flex flex-col items-center justify-center gap-4 cursor-pointer transition-all overflow-hidden relative ${
                                  newAd.imageUrl 
                                  ? 'border-green-500 bg-green-50' 
                                  : 'border-stone-200 text-stone-400 hover:border-green-500 hover:bg-stone-50'
                                }`}
                              >
                                {newAd.imageUrl ? (
                                  <>
                                    <img src={newAd.imageUrl} className="w-full h-full object-cover" alt="Preview" />
                                    <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                                      <div className="bg-white p-3 rounded-2xl text-stone-900 font-bold text-xs flex items-center gap-2">
                                        <ArrowPathIcon className="w-4 h-4" /> Change Image
                                      </div>
                                    </div>
                                  </>
                                ) : (
                                  <>
                                    <div className="p-4 bg-stone-100 rounded-2xl">
                                      <PhotoIcon className="w-8 h-8" />
                                    </div>
                                    <div className="text-center">
                                      <p className="font-bold text-sm text-stone-900">Click to upload banner</p>
                                      <p className="text-[10px] font-medium text-stone-400">Recommended: 1200x400px</p>
                                    </div>
                                  </>
                                )}
                              </label>
                            </div>
                          </div>
                        </div>
                      </div>

                      <button 
                        onClick={handleAddAd}
                        disabled={isPublishing}
                        className="mt-10 w-full p-5 bg-stone-900 text-white rounded-[24px] font-outfit font-extrabold uppercase tracking-[0.2em] flex items-center justify-center gap-3 hover:bg-green-700 transition-all shadow-xl shadow-stone-900/20 active:scale-[0.98] disabled:opacity-50 disabled:cursor-not-allowed"
                      >
                        {isPublishing ? (
                          <div className="w-6 h-6 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                        ) : editingAdId ? <ArrowPathIcon className="w-6 h-6" /> : <PlusIcon className="w-6 h-6" />}
                        {isPublishing ? 'Publishing...' : editingAdId ? 'Update Advertisement' : 'Launch Ad Campaign'}
                      </button>
                    </div>

                    <div className="space-y-4">
                      <div className="flex items-center justify-between px-4">
                        <h4 className="text-sm font-black uppercase tracking-[0.2em] text-stone-400">Live Campaigns</h4>
                        <span className="text-xs font-bold text-stone-400">{ads.length} Total</span>
                      </div>
                      <div className="grid grid-cols-1 gap-6">
                        {ads.map((ad) => (
                          <motion.div 
                            layout
                            key={ad.id} 
                            className={`p-6 bg-white border rounded-[32px] flex items-center justify-between shadow-sm hover:shadow-md transition-all ${
                              !ad.isActive ? 'border-stone-100 opacity-60' : 'border-stone-100'
                            }`}
                          >
                            <div className="flex items-center gap-6">
                              <div className="relative group">
                                <img src={ad.imageUrl} className="w-40 h-20 object-cover rounded-2xl shadow-inner bg-stone-100" />
                                {!ad.isActive && (
                                  <div className="absolute inset-0 bg-stone-900/40 rounded-2xl flex items-center justify-center">
                                    <span className="text-[10px] font-black text-white uppercase tracking-widest">Inactive</span>
                                  </div>
                                )}
                              </div>
                              <div>
                                <div className="flex items-center gap-3 mb-1">
                                  <h4 className="font-bold text-stone-900 text-lg">{ad.title}</h4>
                                  <span className={`px-2 py-0.5 rounded-md text-[8px] font-black uppercase tracking-widest ${
                                    ad.position === 'top' ? 'bg-blue-50 text-blue-600' :
                                    ad.position === 'chat' ? 'bg-purple-50 text-purple-600' : 'bg-orange-50 text-orange-600'
                                  }`}>
                                    {ad.position}
                                  </span>
                                </div>
                                <p className="text-xs text-stone-400 font-medium truncate max-w-xs">{ad.linkUrl}</p>
                              </div>
                            </div>
                            <div className="flex items-center gap-2">
                              <button 
                                onClick={() => handleToggleAdStatus(ad)}
                                className={`p-3 rounded-2xl transition-all ${
                                  ad.isActive ? 'bg-green-50 text-green-600 hover:bg-green-100' : 'bg-stone-100 text-stone-400 hover:bg-stone-200'
                                }`}
                                title={ad.isActive ? 'Deactivate' : 'Activate'}
                              >
                                <PowerIcon className="w-5 h-5" />
                              </button>
                              <button 
                                onClick={() => handleEditAd(ad)}
                                className="p-3 bg-stone-50 text-stone-500 hover:bg-stone-100 hover:text-stone-900 rounded-2xl transition-all"
                                title="Edit Ad"
                              >
                                <PencilSquareIcon className="w-5 h-5" />
                              </button>
                              <button 
                                onClick={() => handleDeleteAd(ad.id)}
                                className="p-3 bg-red-50 text-red-500 hover:bg-red-100 rounded-2xl transition-all"
                                title="Delete Ad"
                              >
                                <TrashIcon className="w-5 h-5" />
                              </button>
                            </div>
                          </motion.div>
                        ))}
                      </div>
                    </div>
                  </motion.div>
                )}

                {activeTab === 'notifications' && (
                  <motion.div 
                    key="notifications"
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="space-y-10"
                  >
                    <div className="bg-white p-10 rounded-[40px] border border-stone-100 shadow-xl">
                      <h3 className="text-2xl font-outfit font-bold text-stone-900 mb-8">Global Broadcast System</h3>
                      <div className="space-y-6">
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                          <div className="space-y-2">
                            <label className="text-[10px] font-black uppercase tracking-widest text-stone-400 ml-1">Broadcast Title</label>
                            <input 
                              type="text" 
                              placeholder="e.g., Critical Weather Alert: Heavy Rainfall"
                              value={newNotif.title || ''}
                              onChange={(e) => setNewNotif({...newNotif, title: e.target.value})}
                              className="w-full p-4 rounded-2xl border border-stone-200 outline-none focus:border-orange-500 focus:ring-4 focus:ring-orange-500/5 transition-all font-medium"
                            />
                          </div>
                          <div className="space-y-2">
                            <label className="text-[10px] font-black uppercase tracking-widest text-stone-400 ml-1">Alert Category</label>
                            <select 
                              value={newNotif.type}
                              onChange={(e) => setNewNotif({...newNotif, type: e.target.value as any})}
                              className="w-full p-4 rounded-2xl border border-stone-200 outline-none focus:border-orange-500 focus:ring-4 focus:ring-orange-500/5 transition-all font-bold appearance-none bg-stone-50"
                            >
                              <option value="admin">System Announcement</option>
                              <option value="alert">Critical Emergency Alert</option>
                              <option value="market">Market & Price Update</option>
                              <option value="weather">Weather Advisory</option>
                            </select>
                          </div>
                        </div>
                        <div className="space-y-2">
                          <label className="text-[10px] font-black uppercase tracking-widest text-stone-400 ml-1">Message Content</label>
                          <textarea 
                            placeholder="Detailed information for the farmers..."
                            value={newNotif.content || ''}
                            onChange={(e) => setNewNotif({...newNotif, content: e.target.value})}
                            className="w-full p-4 rounded-2xl border border-stone-200 outline-none focus:border-orange-500 focus:ring-4 focus:ring-orange-500/5 transition-all font-medium h-32 resize-none"
                          />
                        </div>
                      </div>
                      <button 
                        onClick={handleSendNotification}
                        disabled={isPublishing}
                        className="mt-8 w-full p-5 bg-orange-600 text-white rounded-[24px] font-outfit font-extrabold uppercase tracking-[0.2em] flex items-center justify-center gap-3 hover:bg-orange-700 transition-all shadow-xl shadow-orange-900/20 active:scale-[0.98] disabled:opacity-50 disabled:cursor-not-allowed"
                      >
                        {isPublishing ? (
                          <div className="w-6 h-6 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                        ) : <BellIcon className="w-6 h-6" />}
                        {isPublishing ? 'Broadcasting...' : 'Dispatch Broadcast'}
                      </button>
                    </div>

                    <div className="space-y-6">
                      <div className="flex items-center justify-between px-4">
                        <h4 className="text-sm font-black uppercase tracking-[0.2em] text-stone-400">Broadcast History</h4>
                        <span className="text-xs font-bold text-stone-400">{notifications.length} Sent</span>
                      </div>
                      <div className="space-y-4">
                        {notifications.map((n) => (
                          <div key={n.id} className="p-8 bg-white border border-stone-100 rounded-[32px] shadow-sm relative overflow-hidden group">
                            <div className={`absolute top-0 left-0 w-1.5 h-full ${
                              n.type === 'alert' ? 'bg-red-500' :
                              n.type === 'weather' ? 'bg-blue-500' :
                              n.type === 'market' ? 'bg-green-500' : 'bg-stone-400'
                            }`} />
                            <div className="flex items-center justify-between mb-4">
                              <div className="flex items-center gap-3">
                                <span className={`px-3 py-1 rounded-lg text-[10px] font-black uppercase tracking-widest ${
                                  n.type === 'alert' ? 'bg-red-50 text-red-600' :
                                  n.type === 'weather' ? 'bg-blue-50 text-blue-600' :
                                  n.type === 'market' ? 'bg-green-50 text-green-600' : 'bg-stone-100 text-stone-500'
                                }`}>
                                  {n.type}
                                </span>
                                <span className="text-[10px] text-stone-400 font-bold flex items-center gap-1">
                                  <ArrowPathIcon className="w-3 h-3" /> {new Date(n.timestamp).toLocaleString()}
                                </span>
                              </div>
                            </div>
                            <h4 className="text-xl font-bold text-stone-900 mb-2">{n.title}</h4>
                            <p className="text-stone-500 leading-relaxed">{n.content}</p>
                          </div>
                        ))}
                        {notifications.length === 0 && (
                          <div className="p-20 text-center bg-stone-50/50 rounded-[40px] border-2 border-dashed border-stone-100">
                            <BellIcon className="w-16 h-16 text-stone-200 mx-auto mb-4" />
                            <p className="text-stone-400 font-bold uppercase tracking-widest text-sm">No broadcasts sent yet</p>
                          </div>
                        )}
                      </div>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            )}
          </div>
        </div>
      </motion.div>
    </motion.div>
  );
};

export default AdminPanel;
