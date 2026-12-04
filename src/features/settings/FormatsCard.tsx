import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Ban, CheckCircle2, Download, FileCheck2, Lock, MoveHorizontal } from 'lucide-react';
import { useEffect, useMemo, useState, type DragEvent } from 'react';

import { apiErrorMessage } from '@/api/client';
import { updateSettings, type DepositFormat, type SettingsOverview } from '@/api/settings';
import { FormAlert } from '@/components/form/FormAlert';
import { Button } from '@/components/ui/Button';
import { useToast } from '@/components/ui/Toast';
import { SettingsCard } from '@/features/settings/SettingsCard';

const DRAG_TYPE = 'application/x-ged-format';

/**
 * Formats autorisés (04/12/2026) : chaque format du catalogue se glisse d'une zone à l'autre
 * (Autorisés / Refusés), ou se déplace d'un clic ou au clavier (Entrée, Espace). Les formats
 * déplacés restent signalés jusqu'à l'enregistrement. Le serveur applique la liste au dépôt et
 * aux nouvelles versions ; les programmes et scripts restent toujours refusés.
 */
export function FormatsCard({ data }: { data: SettingsOverview }) {
    const editable = data.can.documentary;
    const client = useQueryClient();
    const toast = useToast();
    const saved = useMemo(() => new Set(data.deposit.formats.filter((f) => f.allowed).map((f) => f.ext)), [data.deposit.formats]);
    const [allowed, setAllowed] = useState<Set<string>>(saved);
    const [over, setOver] = useState<'allowed' | 'refused' | null>(null);
    useEffect(() => setAllowed(new Set(saved)), [saved]);

    const moved = data.deposit.formats.filter((f) => allowed.has(f.ext) !== saved.has(f.ext)).length;
    const save = useMutation({
        mutationFn: () => updateSettings({ 'deposit.formats': data.deposit.formats.filter((f) => allowed.has(f.ext)).map((f) => f.ext) }),
        onSuccess: () => {
            void client.invalidateQueries({ queryKey: ['settings'] });
            void client.invalidateQueries({ queryKey: ['explorer'] });
            toast({ tone: 'success', title: 'Formats enregistrés', message: 'La nouvelle liste s\'applique dès maintenant aux dépôts.' });
        },
    });

    const move = (ext: string, to: 'allowed' | 'refused') => {
        if (!editable) return;
        setAllowed((current) => {
            const next = new Set(current);
            if (to === 'allowed') next.add(ext);
            else next.delete(ext);
            return next;
        });
    };

    const zone = (kind: 'allowed' | 'refused') => {
        const items = data.deposit.formats.filter((f) => allowed.has(f.ext) === (kind === 'allowed'));
        const isAllowed = kind === 'allowed';
        const onDrop = (e: DragEvent) => {
            e.preventDefault();
            setOver(null);
            const ext = e.dataTransfer.getData(DRAG_TYPE);
            if (ext) move(ext, kind);
        };

        return (
            <section
                aria-label={isAllowed ? 'Zone des formats autorisés' : 'Zone des formats refusés'}
                onDragOver={(e) => {
                    if (!editable) return;
                    e.preventDefault();
                    setOver(kind);
                }}
                onDragLeave={() => setOver(null)}
                onDrop={onDrop}
                className={`min-h-[120px] rounded-xl border-2 border-dashed p-3 transition-colors ${
                    over === kind ? (isAllowed ? 'border-ok bg-ok-bg' : 'border-danger bg-danger-bg') : 'border-line bg-naturel/60'
                }`}
            >
                <h3 className={`mb-2 flex items-center gap-1.5 text-[12px] font-bold tracking-[0.6px] uppercase ${isAllowed ? 'text-ok' : 'text-danger'}`}>
                    {isAllowed ? <CheckCircle2 aria-hidden="true" className="size-3.5" /> : <Ban aria-hidden="true" className="size-3.5" />}
                    {isAllowed ? 'Autorisés' : 'Refusés'} ({items.length})
                </h3>
                <ul className="flex flex-wrap gap-1.5">
                    {items.map((f) => (
                        <li key={f.ext}>
                            <FormatChip format={f} allowed={isAllowed} moved={allowed.has(f.ext) !== saved.has(f.ext)} editable={editable} onToggle={() => move(f.ext, isAllowed ? 'refused' : 'allowed')} />
                        </li>
                    ))}
                    {items.length === 0 && <li className="text-[12px] text-ink-3">{isAllowed ? 'Aucun format : glissez-en au moins un ici.' : 'Aucun format refusé.'}</li>}
                </ul>
            </section>
        );
    };

    return (
        <SettingsCard icon={FileCheck2} title="Formats autorisés" wide readOnly={!editable}>
            {save.isError && <FormAlert tone="error">{apiErrorMessage(save.error)}</FormAlert>}
            <p className="mb-3 text-[12.5px] text-ink-2">
                {editable
                    ? 'Glissez un format d\'une zone à l\'autre, ou cliquez dessus. Le contenu réel de chaque fichier est contrôlé, pas seulement son extension.'
                    : 'Formats acceptés au dépôt dans votre organisation. Le contenu réel de chaque fichier est contrôlé, pas seulement son extension.'}
            </p>
            <div className="grid gap-3 md:grid-cols-2">
                {zone('allowed')}
                {zone('refused')}
            </div>
            <p className="mt-3 flex flex-wrap items-center gap-1.5 text-[12px] text-ink-3">
                <Lock aria-hidden="true" className="size-3" />
                Toujours refusés (programmes et scripts) :
                <span className="font-mono text-[11px]">{data.deposit.forbidden.join(', ')}</span>
            </p>
            <p className="mt-1 text-[12px] text-ink-3">Pages HTML et images SVG : jamais affichées dans l'application, seulement téléchargées.</p>
            {editable && (
                <div className="mt-3 flex flex-wrap items-center justify-end gap-2">
                    {moved > 0 && (
                        <span className="mr-auto inline-flex items-center gap-1 text-[12px] font-semibold text-or-brun" role="status">
                            <MoveHorizontal aria-hidden="true" className="size-3.5" />
                            {moved} format{moved > 1 ? 's' : ''} déplacé{moved > 1 ? 's' : ''}, non enregistré{moved > 1 ? 's' : ''}
                        </span>
                    )}
                    <Button variant="secondary" onClick={() => setAllowed(new Set(saved))} disabled={moved === 0 || save.isPending}>
                        Annuler
                    </Button>
                    <Button onClick={() => save.mutate()} disabled={moved === 0 || allowed.size === 0} loading={save.isPending}>
                        Enregistrer
                    </Button>
                </div>
            )}
        </SettingsCard>
    );
}

function FormatChip({ format, allowed, moved, editable, onToggle }: { format: DepositFormat; allowed: boolean; moved: boolean; editable: boolean; onToggle: () => void }) {
    const ext = format.ext.toUpperCase();
    const tone = allowed ? 'border-ok/40 bg-white text-ok' : 'border-danger/40 bg-white text-danger';

    return (
        <button
            type="button"
            draggable={editable}
            disabled={!editable}
            onDragStart={(e) => {
                e.dataTransfer.setData(DRAG_TYPE, format.ext);
                e.dataTransfer.effectAllowed = 'move';
            }}
            onClick={onToggle}
            title={`${format.label}${format.active ? ' : jamais affiché, téléchargement seulement' : ''}`}
            aria-label={`${ext} (${format.label}) : ${allowed ? 'autorisé' : 'refusé'}${moved ? ', modifié' : ''}${editable ? `. Activer pour ${allowed ? 'refuser' : 'autoriser'}` : ''}`}
            className={`inline-flex h-7 items-center gap-1 rounded-md border px-2 font-mono text-[11.5px] font-semibold ${tone} ${
                editable ? 'cursor-grab hover:shadow-sm active:cursor-grabbing' : 'cursor-default'
            } ${moved ? 'ring-2 ring-or ring-offset-1' : ''} disabled:opacity-100`}
        >
            {ext}
            {format.active && <Download aria-hidden="true" className="size-3 text-or-brun" />}
            {moved && <span aria-hidden="true" className="size-1.5 rounded-full bg-or" />}
        </button>
    );
}
