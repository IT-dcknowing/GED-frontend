import { api } from '@/api/client';
import type { ExplorerDocument } from '@/api/explorer';

/*
| Partage nominatif (série 2, point 6.1) : un document est partagé avec des collaborateurs de
| l'organisation, en consultation seule. Distinct de la transmission pour validation, qui suit
| toujours le circuit du type de document.
*/

export type ShareRecipient = { id: number; name: string; department: string | null; role: string | null };

export type SharedDocument = { document: ExplorerDocument; shared_by: string | null; shared_at: string | null };

export type SharedList = {
    data: SharedDocument[];
    meta: { current_page: number; last_page: number; per_page: number; total: number; from: number | null; to: number | null };
};

export async function fetchShareRecipients(): Promise<{ data: ShareRecipient[]; max: number }> {
    const { data } = await api.get<{ data: ShareRecipient[]; max: number }>('/documents/share-recipients');

    return data;
}

export async function listSharedWithMe(page: number): Promise<SharedList> {
    const { data } = await api.get<SharedList>('/documents/shared', { params: { page: page > 1 ? page : undefined } });

    return data;
}

export async function shareDocument(id: number, userIds: number[]): Promise<string> {
    const { data } = await api.post<{ message: string }>(`/documents/${id}/shares`, { user_ids: userIds });

    return data.message;
}

export type DocumentShareEntry = ShareRecipient & { shared_by: string | null; shared_at: string | null };

export async function listDocumentShares(id: number): Promise<DocumentShareEntry[]> {
    const { data } = await api.get<{ data: DocumentShareEntry[] }>(`/documents/${id}/shares`);

    return data.data;
}

export async function revokeShare(id: number, userId: number): Promise<string> {
    const { data } = await api.delete<{ message: string }>(`/documents/${id}/shares/${userId}`);

    return data.message;
}
