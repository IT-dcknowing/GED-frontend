import { api } from '@/api/client';
import { BACKGROUND } from '@/lib/idle';

/*
| Archives (maquette : vArchives) : exercices clôturés candidats, dossiers archivés.
| Proposition puis confirmation par un autre compte, lecture seule, réouverture motivée.
*/

export type ArchiveExercise = {
    id: number;
    year: number;
    status: 'cloture' | 'archive';
    client: { id: number; code: string; name: string } | null;
    folder_id: number | null;
    documents: number;
    unfinished: number;
    closed_on: string | null;
    closed_by: string | null;
    proposal: { by: string | null; at: string | null; own: boolean } | null;
    archived_at: string | null;
    archived_by: string | null;
    can: { propose: boolean; withdraw: boolean; confirm: boolean; reopen: boolean };
};

export type ArchivesOverview = {
    candidates: ArchiveExercise[];
    archived: ArchiveExercise[];
    can: { propose: boolean; confirm: boolean; reopen: boolean };
};

export const ARCHIVE_REASON_MIN = 10;

export async function fetchArchives(): Promise<ArchivesOverview> {
    const { data } = await api.get<ArchivesOverview>('/archives');

    return data;
}

export async function archivesSummary(): Promise<{ count: number }> {
    const { data } = await api.get<{ count: number }>('/archives/summary', BACKGROUND);

    return data;
}

export type ArchiveAction = 'propose' | 'withdraw' | 'refuse' | 'confirm' | 'reopen';

export async function archiveAction(id: number, action: ArchiveAction, reason?: string): Promise<{ exercise: ArchiveExercise; message: string }> {
    const { data } = await api.post<{ data: ArchiveExercise; message: string }>(`/exercises/${id}/archive/${action}`, reason ? { reason: reason.trim() } : undefined);

    return { exercise: data.data, message: data.message };
}
