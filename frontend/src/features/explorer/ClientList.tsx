import { Search } from 'lucide-react';
import { useState } from 'react';

import type { ExplorerClient } from '@/api/explorer';

function initials(name: string): string {
    return name
        .split(/\s+/)
        .filter(Boolean)
        .slice(0, 2)
        .map((w) => w[0]!.toUpperCase())
        .join('');
}

/** Liste des clients de l'Espace Clients (maquette : aside), avec filtre et compteur « À classer ». */
export function ClientList({ clients, selectedId, onSelect }: { clients: ExplorerClient[]; selectedId: number | null; onSelect: (id: number) => void }) {
    const [filter, setFilter] = useState('');
    const term = filter.trim().toLowerCase();
    const visible = term ? clients.filter((c) => `${c.name} ${c.code}`.toLowerCase().includes(term)) : clients;

    return (
        <div className="flex min-h-0 flex-col">
            <div className="relative mx-3 mt-3 mb-2">
                <Search aria-hidden="true" className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-ink-3" />
                <input
                    type="search"
                    value={filter}
                    onChange={(event) => setFilter(event.target.value)}
                    placeholder="Filtrer les clients"
                    aria-label="Filtrer les clients"
                    className="h-8 w-full rounded-[8px] border border-line bg-naturel pr-2.5 pl-8 text-[13px] focus:border-or focus:bg-white focus:outline-none"
                />
            </div>
            <ul aria-label="Clients" className="min-h-0 flex-1 overflow-y-auto px-2 pb-3">
                {visible.map((client) => {
                    const on = client.id === selectedId;

                    return (
                        <li key={client.id}>
                            <button
                                type="button"
                                aria-current={on ? 'true' : undefined}
                                onClick={() => onSelect(client.id)}
                                className={`flex w-full items-center gap-2.5 rounded-[8px] p-2 text-left ${on ? 'bg-sable' : 'hover:bg-sable/50'}`}
                            >
                                <span
                                    aria-hidden="true"
                                    className={`flex size-[30px] shrink-0 items-center justify-center rounded-[7px] text-[11px] font-bold ${on ? 'bg-ebene text-or-clair' : 'bg-[#f1ede2] text-[#5f5949]'}`}
                                >
                                    {initials(client.name)}
                                </span>
                                <span className="min-w-0 flex-1">
                                    <span className="block truncate text-[13px] leading-tight font-semibold text-ebene">{client.name}</span>
                                    <span className="block font-mono text-[11px] text-ink-3">{client.code}</span>
                                </span>
                                {client.inbox_count > 0 && (
                                    <span
                                        title={`${client.inbox_count} document(s) à classer`}
                                        className="shrink-0 rounded-full border border-contour bg-sable px-1.5 text-[10.5px] font-bold text-or-brun tabular-nums"
                                    >
                                        {client.inbox_count}
                                    </span>
                                )}
                            </button>
                        </li>
                    );
                })}
                {visible.length === 0 && <li className="px-2 py-6 text-center text-[12.5px] text-ink-3">Aucun client ne correspond.</li>}
            </ul>
        </div>
    );
}
