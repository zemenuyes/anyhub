'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { X, Bell, AlertTriangle, CheckCircle2, Clock } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { api } from '@/lib/api';
import type { AdminNotification } from '@/lib/api/admin';
import { Spinner } from '@/components/ui/Spinner';

export interface NotificationItem {
  id: string;
  title: string;
  description: string;
  timestamp: string;
  severity: 'high' | 'medium' | 'low';
  read: boolean;
}

interface NotificationDrawerProps {
  isOpen: boolean;
  onClose: () => void;
}

export function NotificationDrawer({ isOpen, onClose }: NotificationDrawerProps) {
  const { user } = useAuth();
  // Start empty — real notifications are loaded from the backend on open
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [loading, setLoading] = useState<boolean>(false);

  const mapBackendNotification = useCallback((n: AdminNotification): NotificationItem => {
    const severity: NotificationItem['severity'] =
      n.priority === 'high' || n.priority === 'critical' ? 'high' :
      n.priority === 'medium' || n.priority === 'warning' ? 'medium' : 'low';

    return {
      id: String(n.id),
      title: n.title || 'Platform Event',
      description: n.message || '',
      timestamp: n.created_at ? new Date(n.created_at).toLocaleTimeString() : 'Recent',
      severity,
      read: n.is_read || false,
    };
  }, []);

  const loadNotifications = useCallback(async () => {
    if (!user?.token) return;
    setLoading(true);
    try {
      const data = await api.adminGetNotifications(user.token);
      if (Array.isArray(data)) {
        const mapped = data.map(mapBackendNotification);
        if (mapped.length > 0) {
          setNotifications(mapped);
        } else {
          setNotifications([]);
        }
      }
    } catch (err) {
      console.error('Failed to load admin notifications:', err);
    } finally {
      setLoading(false);
    }
  }, [user, mapBackendNotification]);

  useEffect(() => {
    if (isOpen) {
      loadNotifications();
    }
  }, [isOpen, loadNotifications]);

  if (!isOpen) return null;

  const filtered = notifications;
  const unreadCount = notifications.filter((n) => !n.read).length;

  const markAllRead = async () => {
    if (user?.token) {
      try {
        const promises = notifications.filter(n => !n.read).map(async (n) => {
          const numericId = Number(n.id);
          if (Number.isInteger(numericId)) await api.adminMarkNotificationRead(numericId, user.token);
        });
        await Promise.all(promises);
        await loadNotifications();
      } catch (err) {
        console.error('Failed to mark all read:', err);
      }
    } else {
      setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
    }
  };

  const markRead = async (id: string) => {
    const numericId = Number(id);
    if (!Number.isInteger(numericId)) return;
    if (user?.token) {
      try {
        await api.adminMarkNotificationRead(numericId, user.token);
        await loadNotifications();
      } catch (err) {
        console.error('Failed to mark read:', err);
      }
    }
  };

  return (
    <div className="fixed inset-0 z-50 overflow-hidden bg-black/60 backdrop-blur-sm transition-opacity">
      <div className="absolute inset-y-0 right-0 max-w-full flex pl-10">
        <div className="w-screen max-w-md bg-zinc-950 border-l border-zinc-800 text-zinc-100 flex flex-col shadow-2xl animate-in slide-in-from-right duration-200">
          
          {/* Header */}
          <div className="p-5 border-b border-zinc-800 flex items-center justify-between bg-zinc-900/60">
            <div className="flex items-center gap-3">
              <div className="p-2.5 bg-orange-600/10 border border-orange-500/20 text-orange-500 rounded-xl">
                <Bell size={20} />
              </div>
              <div>
                <h3 className="text-base font-bold text-white flex items-center gap-2">
                  Admin notifications
                  {unreadCount > 0 && (
                    <span className="px-2 py-0.5 text-[11px] font-extrabold bg-orange-600 text-white rounded-full">
                      {unreadCount} new
                    </span>
                  )}
                </h3>
                <p className="text-xs text-zinc-400">Notices sent to this administrative account</p>
              </div>
            </div>

            <button
              onClick={onClose}
              className="text-zinc-400 hover:text-white p-2 rounded-xl hover:bg-zinc-800 transition-colors"
            >
              <X size={20} />
            </button>
          </div>

          <div className="flex items-center justify-end px-5 py-3 bg-zinc-900/30 border-b border-zinc-800 text-xs">
            {unreadCount > 0 && (
              <button
                onClick={markAllRead}
                className="text-[11px] font-bold text-orange-400 hover:underline shrink-0 ml-2"
              >
                Mark all read
              </button>
            )}
          </div>

          {/* List */}
          <div className="flex-1 overflow-y-auto p-4 space-y-3">
            {loading ? (
              <div className="py-20 flex items-center justify-center">
                <Spinner />
              </div>
            ) : filtered.length === 0 ? (
              <div className="py-20 text-center text-zinc-500 text-sm">
                No notifications in this queue.
              </div>
            ) : (
              filtered.map((item) => {
                let SeverityIcon = CheckCircle2;
                let severityBg = 'border-zinc-800 bg-zinc-900/50';

                if (item.severity === 'high') {
                  SeverityIcon = AlertTriangle;
                  severityBg = 'border-red-500/30 bg-red-950/20';
                } else if (item.severity === 'medium') {
                  SeverityIcon = Clock;
                  severityBg = 'border-amber-500/30 bg-amber-950/20';
                }

                return (
                  <div
                    key={item.id}
                    className={`p-4 rounded-2xl border ${severityBg} ${
                      !item.read ? 'ring-1 ring-orange-500/40' : 'opacity-80'
                    } transition-all relative group`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-2">
                        <SeverityIcon size={16} className={item.severity === 'high' ? 'text-red-400' : item.severity === 'medium' ? 'text-amber-400' : 'text-blue-400'} />

                        <span className="font-bold text-sm text-zinc-100">{item.title}</span>
                      </div>

                      {!item.read && (
                        <button
                          onClick={() => markRead(item.id)}
                          className="w-2.5 h-2.5 rounded-full shrink-0 bg-orange-500 ring-4 ring-orange-500/20"
                          title="Mark read"
                          aria-label={`Mark ${item.title} as read`}
                        />
                      )}
                    </div>

                    <p className="text-xs text-zinc-400 mt-2 leading-relaxed">{item.description}</p>

                    <div className="flex items-center justify-between mt-3 pt-3 border-t border-zinc-800/60">
                      <span className="text-[10px] text-zinc-500 font-mono">{item.timestamp}</span>

                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* Footer */}
          <div className="p-4 bg-zinc-900 border-t border-zinc-800 text-center text-xs text-zinc-500">
            Automated Escalation System • Priority Queue Active
          </div>
        </div>
      </div>
    </div>
  );
}
