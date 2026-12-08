import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Archive, Bell, Calendar, CircleCheck, CircleX, HardDrive, Info, LockOpen, PenLine, Share2, ShieldAlert, Stamp, type LucideIcon } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router';

import { listNotifications, readAllNotifications, readNotification, type AppNotification } from '@/api/header';
import { formatDateTime } from '@/lib/format';

type NotificationList = Awaited<ReturnType<typeof listNotifications>>;

const ICONS: Record<string, LucideIcon> = { stamp: Stamp, 'circle-check': CircleCheck, 'circle-x': CircleX, pencil: PenLine, share: Share2, archive: Archive, 'lock-open': LockOpen, calendar: Calendar, 'hard-drive': HardDrive, 'shield-alert': ShieldAlert };
const TONES: Record<string, string> = { 'circle-check': 'bg-ok-bg text-ok', 'circle-x': 'bg-danger-bg text-danger' };

/**
 * Cloche de l'en-tête (maquette : renderNotifPop) : notifications internes du compte, rafraîchies
 * chaque minute ; un clic ouvre le module concerné et marque la notification comme lue.
 */
export function NotificationBell() {
    const navigate = useNavigate();
    const client = useQueryClient();
    const [open, setOpen] = useState(false);
    const box = useRef<HTMLDivElement>(null);
    const list = useQuery({ queryKey: ['notifications'], queryFn: listNotifications, refetchInterval: 60 * 1000, staleTime: 30 * 1000, meta: { silent: true } });
    const refresh = () => void client.invalidateQueries({ queryKey: ['notifications'] });
    // Lecture optimiste (08/12/2026) : le compteur baisse au clic ; la liste se recharge ensuite.
    const markRead = (id: number | null) =>
        client.setQueryData<NotificationList>(['notifications'], (data) => {
            if (!data) return data;
            const items = data.data.map((n) => (id === null || n.id === id ? { ...n, read: true } : n));

            return { ...data, data: items, unread: id === null ? 0 : Math.max(0, data.unread - (data.data.some((n) => n.id === id && !n.read) ? 1 : 0)) };
        });
    const readOne = useMutation({ mutationFn: (id: number) => readNotification(id), onMutate: (id) => markRead(id), onSettled: refresh });
    const readAll = useMutation({ mutationFn: () => readAllNotifications(), onMutate: () => markRead(null), onSettled: refresh });
    const unread = list.data?.unread ?? 0;

    useEffect(() => {
        const onDown = (event: MouseEvent) => {
            if (box.current && !box.current.contains(event.target as Node)) setOpen(false);
        };
        document.addEventListener('mousedown', onDown);

        return () => document.removeEventListener('mousedown', onDown);
    }, []);

    const openNotification = (n: AppNotification) => {
        if (!n.read) readOne.mutate(n.id);
        setOpen(false);
        if (n.link) navigate(n.link);
    };

    return (
        <div ref={box} className="relative">
            <button
                type="button"
                onClick={() => setOpen((v) => !v)}
                aria-label={unread > 0 ? `Notifications, ${unread} non lue${unread > 1 ? 's' : ''}` : 'Notifications'}
                aria-expanded={open}
                className="relative inline-flex size-9 items-center justify-center rounded-lg border border-line bg-white text-ink-2 hover:bg-sable hover:text-or-brun"
            >
                <Bell aria-hidden="true" className="size-[17px]" />
                {unread > 0 && (
                    <span aria-hidden="true" className="absolute -top-1 -right-1 min-w-[18px] rounded-full bg-danger px-1 text-[10.5px] leading-[18px] font-bold text-white tabular-nums">
                        {unread > 99 ? '99+' : unread}
                    </span>
                )}
            </button>
            {open && (
                <div
                    role="region"
                    aria-label="Notifications"
                    className="absolute top-[calc(100%+8px)] right-0 z-50 w-[min(360px,calc(100vw-2rem))] rounded-xl border border-line bg-white shadow-[0_24px_60px_-20px_rgba(26,26,26,0.35)]"
                >
                    <div className="flex items-center justify-between gap-2 border-b border-line-soft px-3.5 py-2.5">
                        <b className="text-[13.5px]">Notifications</b>
                        {unread > 0 && (
                            <button type="button" onClick={() => readAll.mutate()} className="text-[12px] font-semibold text-or-brun hover:underline">
                                Tout marquer comme lu
                            </button>
                        )}
                    </div>
                    <div className="max-h-[60vh] overflow-y-auto p-1.5">
                        {list.isPending && <p className="px-3 py-3 text-[12.5px] text-ink-3">Chargement</p>}
                        {list.data && list.data.data.length === 0 && <p className="px-3 py-4 text-center text-[12.5px] text-ink-3">Aucune notification</p>}
                        {list.data?.data.map((n) => {
                            const Icon = ICONS[n.icon] ?? Info;

                            return (
                                <button
                                    key={n.id}
                                    type="button"
                                    onClick={() => openNotification(n)}
                                    className={`flex w-full items-start gap-2.5 rounded-lg px-2.5 py-2 text-left hover:bg-sable ${n.read ? '' : 'bg-naturel'}`}
                                >
                                    <span className={`mt-0.5 inline-flex size-7 shrink-0 items-center justify-center rounded-lg ${TONES[n.icon] ?? 'bg-sable text-or-brun'}`}>
                                        <Icon aria-hidden="true" className="size-[15px]" />
                                    </span>
                                    <span className="min-w-0 flex-1">
                                        <span className={`block text-[12.5px] leading-snug ${n.read ? 'text-ink-2' : 'font-semibold text-ink'}`}>{n.text}</span>
                                        <span className="mt-0.5 block text-[11px] text-ink-3">{formatDateTime(n.created_at)}</span>
                                    </span>
                                    {!n.read && <span title="Non lue" className="mt-1.5 size-2 shrink-0 rounded-full bg-or" />}
                                </button>
                            );
                        })}
                    </div>
                </div>
            )}
        </div>
    );
}
