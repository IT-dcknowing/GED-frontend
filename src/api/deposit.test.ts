import { AxiosError, AxiosHeaders } from 'axios';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { api, apiErrorMessage } from '@/api/client';
import { DEPOSIT_BATCH_SIZE, PartialDepositError, depositDocuments, type DepositPayload } from '@/api/explorer';

const payload = (count: number): DepositPayload => ({
    space: 'cabinet',
    client_id: null,
    document_type_id: 3,
    exercise: null,
    folder_id: 7,
    document_date: '2026-12-02',
    tiers: '',
    label: '',
    amount: '',
    files: Array.from({ length: count }, (_, i) => new File([`contenu ${i}`], `fichier-${i}.txt`, { type: 'text/plain' })),
});

function filesSent(call: unknown[]): number {
    return (call[1] as FormData).getAll('files[]').length;
}

afterEach(() => vi.restoreAllMocks());

describe('dépôt de nombreux fichiers (02/12/2026)', () => {
    it('envoie les fichiers par lots de 20 et regroupe les documents déposés', async () => {
        const post = vi.spyOn(api, 'post').mockImplementation(async (_url, form) => ({
            data: { data: (form as FormData).getAll('files[]').map((_, i) => ({ id: i })), folder_id: 7 },
        }));

        const result = await depositDocuments(payload(45));

        expect(DEPOSIT_BATCH_SIZE).toBe(20);
        expect(post).toHaveBeenCalledTimes(3);
        expect(post.mock.calls.map(filesSent)).toEqual([20, 20, 5]);
        expect(result.documents).toHaveLength(45);
        expect(result.folderId).toBe(7);
    });

    it('suit la progression de l’envoi sur l’ensemble des lots (08/12/2026)', async () => {
        vi.spyOn(api, 'post').mockImplementation(async (_url, form, config) => {
            config?.onUploadProgress?.({ loaded: 50, total: 100, bytes: 50, lengthComputable: true });
            config?.onUploadProgress?.({ loaded: 100, total: 100, bytes: 50, lengthComputable: true });

            return { data: { data: (form as FormData).getAll('files[]').map((_, i) => ({ id: i })), folder_id: 7 } };
        });
        const steps: number[] = [];

        await depositDocuments(payload(40), (fraction) => steps.push(Math.round(fraction * 100)));

        // Deux lots de taille voisine : chacun compte pour la moitié environ, la progression ne recule jamais.
        expect(steps).toHaveLength(4);
        expect(steps).toEqual([...steps].sort((x, y) => x - y));
        expect(steps[1]).toBeGreaterThanOrEqual(45);
        expect(steps[1]).toBeLessThanOrEqual(55);
        expect(steps[3]).toBe(100);
    });

    it('signale les fichiers déjà déposés quand un lot suivant échoue', async () => {
        const refusal = new AxiosError('422', 'ERR_BAD_REQUEST', { headers: new AxiosHeaders() });
        vi.spyOn(api, 'post')
            .mockResolvedValueOnce({ data: { data: [], folder_id: 7 } })
            .mockRejectedValueOnce(refusal);

        const error = await depositDocuments(payload(30)).catch((e: unknown) => e);

        expect(error).toBeInstanceOf(PartialDepositError);
        expect((error as PartialDepositError).deposited).toBe(20);
        expect((error as PartialDepositError).reason).toBe(refusal);
    });

    it('donne un message précis quand la réponse du serveur est illisible', () => {
        const headers = new AxiosHeaders();
        const error = new AxiosError('400', 'ERR_BAD_REQUEST', { headers }, null, {
            status: 400,
            statusText: 'Bad Request',
            headers: {},
            config: { headers },
            data: '<br /><b>Warning</b>: Maximum number of allowable file uploads has been exceeded{"data":[]}',
        });

        expect(apiErrorMessage(error)).toBe('Le serveur a renvoyé une réponse inattendue (code 400). Réessayez ; si l’erreur persiste, prévenez l’administrateur.');
    });

    it('affiche la raison donnée par le serveur quand sa configuration est incomplète (503)', () => {
        const headers = new AxiosHeaders();
        const message = "Opération impossible : le chiffrement des documents n'est pas configuré sur le serveur. Prévenez l'administrateur de la plateforme.";
        const error = new AxiosError('503', 'ERR_BAD_RESPONSE', { headers }, null, {
            status: 503,
            statusText: 'Service Unavailable',
            headers: {},
            config: { headers },
            data: { message, code: 'SERVER_CONFIGURATION' },
        });

        expect(apiErrorMessage(error)).toBe(message);
    });
});
