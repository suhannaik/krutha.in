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

export const AdminPanel: React.FC<AdminPanelProps> = ({ onClose }) => {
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
        gemini: '/api/admin/stats'
      };
      const res = await fetch(endpoints[activeTab]);
      if (res.ok) {
        const data = await res.json();
        if (activeTab === 'stats') setStats(data);
        else if (activeTab === 'users') setUsers(data);
        else if (activeTab === 'ads') setAds(data);
        else if (activeTab === 'notifications') setNotifications(data);
      }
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
        const updatedAds = await fetch('/api/admin/ads').then(r => r.json());
        setAds(updatedAds);
      } else {
        const errorData = await res.json().catch(() => ({}));
        showToast(errorData.error || 'Failed to save ad', 'error');
      }
    } catch (err: any) {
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
      className="fixed inset-0 z-[100] bg-stone-950/80 backdrop-blur-xl flex items-center justify-center p-4 md:p-8 font-outfit"
    >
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
        className="bg-white w-full max-w-7xl h-full max-h-[92vh] rounded-[48px] shadow-2xl overflow-hidden flex flex-col border border-stone-100"
      >
        {/* Top bar */}
        <div className="px-8 py-6 border-b border-stone-100 flex items-center justify-between bg-stone-50/50">
          <div className="flex items-center gap-4">
            <div className="p-4 bg-gradient-to-br from-green-600 to-green-800 text-white rounded-[24px] shadow-xl">
              <ShieldCheckIcon className="w-8 h-8" />
            </div>
            <div>
              <h2 className="text-3xl font-extrabold text-stone-900 tracking-tight">Krutha Admin</h2>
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
                className={`w-full flex items-center gap-4 p-4 rounded-2xl font-bold transition-all ${
                  activeTab === tab.id 
                    ? 'bg-stone-900 text-white shadow-xl' 
                    : 'text-stone-500 hover:bg-white hover:shadow-md'
                }`}
              >
                <tab.icon className={`w-6 h-6 ${activeTab === tab.id ? 'text-white' : tab.color}`} />
                <span className="flex-1 text-left">{tab.label}</span>
              </button>
            ))}
          </div>

          {/* Main Workspace Panel */}
          <div className="flex-1 overflow-y-auto p-10 bg-stone-50/20">
            {isLoading ? (
              <div className="flex flex-col items-center justify-center h-full gap-4">
                <div className="w-12 h-12 border-4 border-green-600 border-t-transparent rounded-full animate-spin" />
                <p className="text-stone-400 font-bold uppercase text-xs tracking-widest">Loading Telemetry...</p>
              </div>
            ) : (
              <div>
                {activeTab === 'stats' && (
                  <div className="space-y-8">
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
                      <div className="p-6 bg-white border border-stone-100 rounded-[28px] shadow-sm">
                        <UsersIcon className="w-8 h-8 text-blue-600 mb-2" />
                        <p className="text-stone-400 font-bold uppercase text-[9px] tracking-widest">Total Farmers</p>
                        <h3 className="text-3xl font-black text-stone-900">{stats?.totalUsers || 0}</h3>
                      </div>
                      <div className="p-6 bg-white border border-stone-100 rounded-[28px] shadow-sm">
                        <ChartBarIcon className="w-8 h-8 text-indigo-600 mb-2" />
                        <p className="text-stone-400 font-bold uppercase text-[9px] tracking-widest">Active Farmers</p>
                        <h3 className="text-3xl font-black text-stone-900">{stats?.activeUsers || 0}</h3>
                      </div>
                      <div className="p-6 bg-white border border-stone-100 rounded-[28px] shadow-sm">
                        <SparklesIcon className="w-8 h-8 text-purple-600 mb-2" />
                        <p className="text-stone-400 font-bold uppercase text-[9px] tracking-widest">AI Queries Today</p>
                        <h3 className="text-3xl font-black text-stone-900">{stats?.totalQueries || 0}</h3>
                      </div>
                      <div className="p-6 bg-white border border-stone-100 rounded-[28px] shadow-sm">
                        <MegaphoneIcon className="w-8 h-8 text-green-600 mb-2" />
                        <p className="text-stone-400 font-bold uppercase text-[9px] tracking-widest">Active Ads</p>
                        <h3 className="text-3xl font-black text-stone-900">{ads.filter(a => a.isActive).length}</h3>
                      </div>
                    </div>
                  </div>
                )}

                {activeTab === 'users' && (
                  <div className="space-y-6">
                    <div className="flex justify-between items-center">
                      <input 
                        type="text" 
                        placeholder="Search farmers..." 
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        className="px-4 py-2 bg-white border border-stone-200 rounded-xl text-xs font-bold w-64 outline-none"
                      />
                      <button 
                        onClick={handleExportUsers}
                        className="px-4 py-2 bg-stone-900 text-white text-xs font-bold rounded-xl flex items-center gap-2"
                      >
                        <ArrowDownTrayIcon className="w-4 h-4" /> Export CSV
                      </button>
                    </div>
                    <div className="bg-white border border-stone-200 rounded-2xl overflow-hidden">
                      <table className="w-full text-left text-xs">
                        <thead className="bg-stone-50 border-b border-stone-200 text-stone-500 font-bold">
                          <tr>
                            <th className="p-4">Name</th>
                            <th className="p-4">Email</th>
                            <th className="p-4">Language</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-stone-100">
                          {filteredUsers.map((u) => (
                            <tr key={u.id}>
                              <td className="p-4 font-bold">{u.name}</td>
                              <td className="p-4">{u.email || 'N/A'}</td>
                              <td className="p-4">{u.profile?.language || 'English'}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}

                {activeTab === 'ads' && (
                  <div className="space-y-6">
                    <div id="ad-form" className="bg-white p-6 border border-stone-200 rounded-2xl space-y-4">
                      <h4 className="font-black text-sm uppercase">Create New Ad Campaign</h4>
                      <div className="grid grid-cols-2 gap-4">
                        <input 
                          type="text" 
                          placeholder="Ad Title" 
                          value={newAd.title}
                          onChange={(e) => setNewAd({ ...newAd, title: e.target.value })}
                          className="px-4 py-2 border rounded-xl text-xs font-bold"
                        />
                        <input 
                          type="text" 
                          placeholder="Image URL" 
                          value={newAd.imageUrl}
                          onChange={(e) => setNewAd({ ...newAd, imageUrl: e.target.value })}
                          className="px-4 py-2 border rounded-xl text-xs font-bold"
                        />
                        <input 
                          type="text" 
                          placeholder="Link URL" 
                          value={newAd.linkUrl}
                          onChange={(e) => setNewAd({ ...newAd, linkUrl: e.target.value })}
                          className="px-4 py-2 border rounded-xl text-xs font-bold"
                        />
                      </div>
                      <button 
                        onClick={handleAddAd}
                        disabled={isPublishing}
                        className="px-6 py-2.5 bg-green-700 text-white rounded-xl text-xs font-black uppercase tracking-wider"
                      >
                        {isPublishing ? 'Publishing...' : 'Publish Campaign'}
                      </button>
                    </div>
                  </div>
                )}

                {activeTab === 'notifications' && (
                  <div className="space-y-6">
                    <div className="bg-white p-6 border border-stone-200 rounded-2xl space-y-4">
                      <h4 className="font-black text-sm uppercase">Broadcast System Notification</h4>
                      <input 
                        type="text" 
                        placeholder="Notification Title" 
                        value={newNotif.title}
                        onChange={(e) => setNewNotif({ ...newNotif, title: e.target.value })}
                        className="w-full px-4 py-2 border rounded-xl text-xs font-bold"
                      />
                      <textarea 
                        placeholder="Notification Body" 
                        value={newNotif.content}
                        onChange={(e) => setNewNotif({ ...newNotif, content: e.target.value })}
                        className="w-full px-4 py-2 border rounded-xl text-xs font-bold h-24"
                      />
                      <button 
                        onClick={handleSendNotification}
                        disabled={isPublishing}
                        className="px-6 py-2.5 bg-orange-600 text-white rounded-xl text-xs font-black uppercase tracking-wider"
                      >
                        {isPublishing ? 'Sending...' : 'Broadcast to All Users'}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </motion.div>
    </motion.div>
  );
};

export default AdminPanel;
