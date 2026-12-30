"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Bell, Check } from "lucide-react";

type Notification = { id: string; title: string; body: string; readAt: string | null; createdAt: string };

export function NotificationBell() {
  const [signedIn, setSignedIn] = useState(false);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const unreadCount = notifications.filter((notification) => !notification.readAt).length;

  const refresh = useCallback(async () => {
    try {
      const sessionResponse = await fetch("/api/auth/customer");
      const session = await sessionResponse.json();
      const hasSession = Boolean(session.user);
      setSignedIn(hasSession);
      if (!hasSession) {
        setNotifications([]);
        setOpen(false);
        return;
      }
      const response = await fetch("/api/account/notifications");
      if (response.ok) setNotifications((await response.json()).notifications);
    } catch {
      // Keep the bell quiet if the session or notification request is temporarily unavailable.
    }
  }, []);

  useEffect(() => {
    void refresh();
    window.addEventListener("customer-auth-changed", refresh);
    const interval = window.setInterval(() => void refresh(), 30_000);
    return () => {
      window.removeEventListener("customer-auth-changed", refresh);
      window.clearInterval(interval);
    };
  }, [refresh]);

  useEffect(() => {
    function handlePointerDown(event: PointerEvent) {
      if (event.target instanceof Node && !menuRef.current?.contains(event.target)) setOpen(false);
    }
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

  async function markRead(id: string) {
    if (loading || notifications.find((notification) => notification.id === id)?.readAt) return;
    setLoading(true);
    try {
      const response = await fetch("/api/account/notifications", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id }),
      });
      if (response.ok) setNotifications((current) => current.map((notification) => notification.id === id ? { ...notification, readAt: new Date().toISOString() } : notification));
    } catch {
      // Keep the menu usable if marking a notification read fails.
    } finally {
      setLoading(false);
    }
  }

  if (!signedIn) return null;
  return <div className="relative" ref={menuRef}>
    <button type="button" aria-label={unreadCount ? `Notifications, ${unreadCount} unread` : "Notifications"} aria-expanded={open} onClick={() => setOpen((value) => !value)} className="relative grid h-10 w-10 place-items-center rounded-full border border-ink/15 hover:bg-sage">
      <Bell size={19}/>
      {unreadCount > 0 && <span className="absolute -right-1 -top-1 grid h-[18px] min-w-[18px] place-items-center rounded-full bg-forest px-1 text-[10px] text-white">{unreadCount > 9 ? "9+" : unreadCount}</span>}
    </button>
    {open && <section aria-label="Notifications" className="absolute right-0 top-12 z-50 w-[min(22rem,calc(100vw-2rem))] overflow-hidden rounded-xl border border-ink/10 bg-white shadow-xl">
      <div className="flex items-center justify-between border-b border-ink/10 px-4 py-3"><h2 className="font-serif text-lg">Notifications</h2>{unreadCount > 0 && <span className="text-[10px] text-ink/50">{unreadCount} unread</span>}</div>
      <div className="max-h-[min(65vh,28rem)] overflow-y-auto p-2">
        {!notifications.length ? <p className="px-3 py-8 text-center text-xs text-ink/50">You’re all caught up.</p> : notifications.map((notification) => <button key={notification.id} type="button" disabled={loading} onClick={() => void markRead(notification.id)} className={`block w-full rounded-lg p-3 text-left hover:bg-sage/30 disabled:cursor-default ${notification.readAt ? "" : "bg-sage/40"}`}>
          <span className="flex items-start justify-between gap-3"><span className="min-w-0"><span className="block text-xs font-medium text-ink">{notification.title}</span><span className="mt-1 block text-xs leading-5 text-ink/65">{notification.body}</span><span className="mt-2 block text-[9px] text-ink/45">{new Date(notification.createdAt).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}</span></span>{!notification.readAt && <span className="shrink-0 rounded-full p-1.5 text-forest" aria-label="Unread"><Check size={14}/></span>}</span>
        </button>)}
      </div>
    </section>}
  </div>;
}
