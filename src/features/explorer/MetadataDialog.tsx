import { Pencil } from 'lucide-react';
import { useEffect, useState } from 'react';

import type { ExplorerDocument, MetadataPayload } from '@/api/explorer';
import { FormAlert } from '@/components/form/FormAlert';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { useCurrentUser } from '@/features/auth/useAuth';

const inputClass =
    'h-[38px] w-full rounded-[9px] border border-line bg-white px-3 text-[13.5px] placeholder:text-ink-3 focus:border-or focus:shadow-[0_0_0_3px_rgba(201,162,39,0.14)] focus:outline-none';

/**
 * Modification des métadonnées (INC-07, décisions L1 et L2) : date, tiers, libellé, montant.
 * Aucune nouvelle version ; le nom du fichier est recalculé ; l'opération est journalisée.
 */
export function MetadataDialog({
    document,
    loading,
    error,
    onSubmit,
    onClose,
}: {
    document: ExplorerDocument | null;
    loading: boolean;
    error: string | null;
    onSubmit: (payload: MetadataPayload) => void;
    onClose: () => void;
}) {
    // Exemple du champ Tiers : le nom de l'organisation connectée (Paramètres › Identité).
    const { data: me } = useCurrentUser();
    const orgName = me?.company?.short_name || me?.company?.name || '';
    const [form, setForm] = useState<MetadataPayload>({ document_date: '', tiers: '', label: '', amount: '' });

    useEffect(() => {
        if (document) {
            setForm({
                document_date: document.document_date ?? '',
                tiers: document.tiers ?? '',
                label: document.label,
                amount: document.amount !== null ? String(document.amount) : '',
            });
        }
    }, [document]);

    if (!document) return null;
    const set = (patch: Partial<MetadataPayload>) => setForm((c) => ({ ...c, ...patch }));

    return (
        <Modal
            open
            onClose={onClose}
            icon={Pencil}
            tone="gold"
            title="Modifier les informations"
            subtitle={document.name}
            note="Le nom du fichier est recalculé ; aucune nouvelle version n'est créée."
            footer={
                <>
                    <Button variant="secondary" onClick={onClose} disabled={loading}>
                        Annuler
                    </Button>
                    <Button onClick={() => onSubmit(form)} loading={loading} disabled={!form.document_date || form.label.trim().length < 2}>
                        Enregistrer
                    </Button>
                </>
            }
        >
            {error && <FormAlert tone="error">{error}</FormAlert>}
            {document.status === 'valide' && (
                <p className="mb-3 rounded-lg border border-line-soft bg-naturel px-3 py-2 text-[12.5px] text-ink-2">
                    Document validé : la modification reste possible pour son valideur et le Responsable GED, et elle est journalisée (ancienne et nouvelle valeur).
                </p>
            )}
            <div className="grid gap-3 sm:grid-cols-2">
                <label className="text-xs font-semibold text-ink-2">
                    Date du document
                    <input type="date" className={`${inputClass} mt-1`} value={form.document_date} onChange={(e) => set({ document_date: e.target.value })} />
                </label>
                <label className="text-xs font-semibold text-ink-2">
                    Tiers
                    <input className={`${inputClass} mt-1`} value={form.tiers} maxLength={120} placeholder={orgName ? `ex. ${orgName}` : 'Nom du tiers'} onChange={(e) => set({ tiers: e.target.value })} />
                </label>
                <label className="text-xs font-semibold text-ink-2">
                    Libellé
                    <input className={`${inputClass} mt-1`} value={form.label} maxLength={160} onChange={(e) => set({ label: e.target.value })} />
                </label>
                {document.space === 'client' && (
                    <label className="text-xs font-semibold text-ink-2">
                        Montant TTC (FCFA)
                        <input className={`${inputClass} mt-1`} inputMode="numeric" value={form.amount} placeholder="facultatif" onChange={(e) => set({ amount: e.target.value })} />
                    </label>
                )}
            </div>
        </Modal>
    );
}
