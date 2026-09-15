"use client";

import { useState, useRef, useEffect } from "react";
import { useNotifications } from "./NotificationProvider";
import Link from "next/link";
import { formatDistanceToNow } from "date-fns";
import { vi } from "date-fns/locale";

export function NotificationDropdown() {
  const { notifications, unreadCount, markAsRead, markAllAsRead } = useNotifications();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (ref.current && !ref.current.contains(event.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  return (
    <div className="relative" ref={ref}>
      <button 
        onClick={() => setOpen(!open)}
        className="w-10 h-10 border-2 border-black dark:border-white shadow-[2px_2px_0px_#000] dark:shadow-[2px_2px_0px_#fff] bg-white dark:bg-black flex items-center justify-center hover:bg-yellow-300 dark:hover:bg-blue-600 transition-colors relative"
        title="Thông báo"
      >
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
          <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"></path>
          <path d="M13.73 21a2 2 0 0 1-3.46 0"></path>
        </svg>
        {unreadCount > 0 && (
          <span className="absolute -top-2 -right-2 bg-red-500 text-white text-[10px] font-black w-5 h-5 flex items-center justify-center rounded-full border-2 border-black">
            {unreadCount > 99 ? "99+" : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 mt-3 w-80 sm:w-96 bg-white dark:bg-[#12141c] border-4 border-black dark:border-white shadow-[8px_8px_0px_#000] dark:shadow-[8px_8px_0px_#fff] z-50 flex flex-col">
          <div className="flex items-center justify-between p-4 border-b-4 border-black dark:border-white">
            <h3 className="font-black text-lg text-black dark:text-white uppercase tracking-wider">Thông báo</h3>
            {unreadCount > 0 && (
              <button 
                onClick={markAllAsRead}
                className="text-xs font-bold text-blue-600 dark:text-blue-400 hover:underline"
              >
                Đánh dấu đã đọc tất cả
              </button>
            )}
          </div>
          <div className="max-h-[400px] overflow-y-auto">
            {notifications.length === 0 ? (
              <div className="p-8 text-center text-gray-500 font-medium">
                Chưa có thông báo nào.
              </div>
            ) : (
              <ul className="divide-y-2 divide-black dark:divide-white">
                {notifications.map((notif) => (
                  <li 
                    key={notif.id}
                    className={`p-4 transition-colors hover:bg-gray-50 dark:hover:bg-white/5 ${notif.is_read ? 'opacity-70' : 'bg-blue-50 dark:bg-blue-900/20'}`}
                  >
                    <div className="flex gap-3">
                      {!notif.is_read && (
                        <div className="w-2 h-2 rounded-full bg-blue-500 mt-1.5 flex-shrink-0" />
                      )}
                      <div className="flex-1 min-w-0">
                        {notif.link ? (
                          <Link 
                            href={notif.link}
                            onClick={() => {
                              if (!notif.is_read) markAsRead(notif.id);
                              setOpen(false);
                            }}
                            className="block"
                          >
                            <p className="font-bold text-black dark:text-white mb-1 leading-tight">{notif.title}</p>
                            <p className="text-sm text-gray-700 dark:text-gray-300 mb-2">{notif.message}</p>
                          </Link>
                        ) : (
                          <div onClick={() => !notif.is_read && markAsRead(notif.id)} className="cursor-pointer">
                            <p className="font-bold text-black dark:text-white mb-1 leading-tight">{notif.title}</p>
                            <p className="text-sm text-gray-700 dark:text-gray-300 mb-2">{notif.message}</p>
                          </div>
                        )}
                        <p className="text-[11px] text-gray-500 font-bold uppercase tracking-wider">
                          {formatDistanceToNow(new Date(notif.created_at), { addSuffix: true, locale: vi })}
                        </p>
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
