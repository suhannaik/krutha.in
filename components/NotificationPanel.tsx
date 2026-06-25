
import React from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { AppNotification } from '../types';
import { BellIcon, CloudIcon, BanknotesIcon, ExclamationTriangleIcon, XMarkIcon } from '@heroicons/react/24/outline';

interface NotificationPanelProps {
  notifications: AppNotification[];
  onClose: () => void;
  onClear: () => void;
}

const NotificationPanel: React.FC<NotificationPanelProps> = ({ notifications, onClose, onClear }) => {
  return (
    <motion.div 
      initial={{ x: 400, opacity: 0 }}
      animate={{ x: 0, opacity: 1 }}
      exit={{ x: 400, opacity: 0 }}
      className="fixed right-0 top-0 h-full w-full md:w-96 glass-effect z-[100] shadow-2xl p-6 overflow-y-auto border-l border-stone-200"
    >
      <div className="flex items-center justify-between mb-8">
        <h2 className="text-2xl font-black text-green-900 flex items-center gap-2">
          <BellIcon className="w-6 h-6" /> Krutha Alerts
        </h2>
        <div className="flex gap-2">
          <button onClick={onClear} className="text-xs text-stone-500 hover:text-red-500 font-bold uppercase tracking-wider">Clear All</button>
          <button onClick={onClose} className="p-2 hover:bg-stone-100 rounded-full"><XMarkIcon className="w-6 h-6 text-stone-600" /></button>
        </div>
      </div>

      <div className="space-y-4">
        <AnimatePresence>
          {notifications.length === 0 ? (
            <div className="text-center py-20 text-stone-400">
              <BellIcon className="w-12 h-12 mx-auto mb-4 opacity-20" />
              <p>Everything looks good today!</p>
            </div>
          ) : (
            notifications.map((n) => (
              <motion.div 
                key={n.id}
                layout
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.95 }}
                className="p-4 bg-white rounded-2xl border border-stone-100 shadow-sm relative group overflow-hidden"
              >
                <div className={`absolute top-0 left-0 w-1 h-full ${
                  n.type === 'weather' ? 'bg-blue-400' : 
                  n.type === 'market' ? 'bg-amber-400' : 'bg-red-500'
                }`} />
                <div className="flex gap-3">
                  <div className="mt-1">
                    {n.type === 'weather' && <CloudIcon className="w-5 h-5 text-blue-500" />}
                    {n.type === 'market' && <BanknotesIcon className="w-5 h-5 text-amber-500" />}
                    {n.type === 'alert' && <ExclamationTriangleIcon className="w-5 h-5 text-red-500" />}
                  </div>
                  <div>
                    <h3 className="font-bold text-stone-800 text-sm">{n.title}</h3>
                    <p className="text-sm text-stone-600 mt-1 leading-snug">{n.content}</p>
                    <p className="text-[10px] text-stone-400 mt-2 font-medium">
                      {new Date(n.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </p>
                  </div>
                </div>
              </motion.div>
            ))
          )}
        </AnimatePresence>
      </div>
    </motion.div>
  );
};

export default NotificationPanel;
