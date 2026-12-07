import { api } from '@/api/client';
import { BACKGROUND } from '@/lib/idle';

/*
| En-tête (maquette : renderHeader) : recherche globale et notifications internes.
*/

export type SearchResults = {
    q: string;
    /** Nombre total de documents trouvés (seuls les premiers sont listés ici). */
    documents_total?: number;
    documents: {
        id: number;
        name: string;
        label: string;
        status: string;
        status_label: string;
        space: 'client' | 'cabinet';
        client: { id: number; code: string; name: string } | null;
        /** Partagé nommément avec le compte : il s'ouvre depuis « Partagés avec moi ». */
        shared?: boolean;
        folder_id: number | null;
        folder_path: string | null;
        /** Trouvé dans le contenu du fichier (index de mots chiffrés, étape 3). */
        in_content?: boolean;
    }[];
    clients: { id: number; code: string; name: string; is_active: boolean }[];
    folders: { id: number; name: string; path: string; space: 'client' | 'cabinet'; client: { id: number; name: string } | null }[];
};

export type AppNotification = {
    id: number;
    kind: string;
    icon: string;
    text: string;
    link: string | null;
    read: boolean;
    created_at: string | null;
};

export async function searchGlobal(q: string): Promise<SearchResults> {
    const { data } = await api.get<SearchResults>('/search', { params: { q } });

    return data;
}

export async function listNotifications(): Promise<{ data: AppNotification[]; unread: number }> {
    const { data } = await api.get<{ data: AppNotification[]; unread: number }>('/notifications', BACKGROUND);

    return data;
}

export async function readNotification(id: number): Promise<void> {
    await api.post(`/notifications/${id}/read`);
}

export async function readAllNotifications(): Promise<void> {
    await api.post('/notifications/read-all');
}

/** Adresse de l'Explorateur pour un résultat de recherche. */
export function explorerLink(target: { space: 'client' | 'cabinet'; clientId?: number | null; folderId?: number | null; documentId?: number | null }): string {
    const params = new URLSearchParams();
    if (target.space === 'cabinet') params.set('space', 'cabinet');
    if (target.clientId) params.set('client', String(target.clientId));
    if (target.folderId) params.set('folder', String(target.folderId));
    if (target.documentId) params.set('document', String(target.documentId));

    return `/explorateur?${params.toString()}`;
}
