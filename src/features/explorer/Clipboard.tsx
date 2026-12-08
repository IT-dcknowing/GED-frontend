import { ClipboardPaste, Copy, Scissors } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

import type { PasteMode, Space } from '@/api/explorer';
import { FormAlert } from '@/components/form/FormAlert';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';

/*
| Copier, couper, coller (08/12/2026), comme dans l'explorateur de Windows : Ctrl+C ou Ctrl+X sur les
| éléments sélectionnés, puis Ctrl+V dans le dossier ouvert. Le presse-papiers vit dans la page ; il
| retient l'espace d'origine, car on ne colle que dans le même dossier client ou dans l'espace
| interne. Le serveur contrôle chaque élément.
*/

export type ClipboardItem = { id: number; name: string };

export type ClipboardState = {
    mode: PasteMode;
    space: Space;
    clientId: number | null;
    documents: ClipboardItem[];
    folders: ClipboardItem[];
};

export const clipboardCount = (clip: ClipboardState) => clip.documents.length + clip.folders.length;

export const elements = (n: number) => `${n} élément${n > 1 ? 's' : ''}`;

/** Touche du système : ⌘ sur Mac, Ctrl ailleurs. */
export const MOD = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform) ? '⌘' : 'Ctrl';

/** Saisie en cours ou fenêtre ouverte : les raccourcis gardent leur sens habituel. */
function ignored(event: KeyboardEvent): boolean {
    const target = event.target as HTMLElement | null;
    const editable = target?.closest('input, textarea, select, [contenteditable="true"]');
    // Une case à cocher reste « neutre » : on peut cocher puis copier sans cliquer ailleurs.
    const typing = editable && !(editable instanceof HTMLInputElement && ['checkbox', 'radio'].includes(editable.type));

    return Boolean(typing) || document.querySelector('[role="dialog"]') !== null;
}

/** Raccourcis Ctrl+C, Ctrl+X, Ctrl+V (⌘ sur Mac) et Échap pour vider le presse-papiers. */
export function useClipboardShortcuts(handlers: { copy: () => void; cut: () => void; paste: () => void; clear: () => void }) {
    const ref = useRef(handlers);

    useEffect(() => {
        ref.current = handlers;
    });

    useEffect(() => {
        const onKeyDown = (event: KeyboardEvent) => {
            if (event.defaultPrevented || event.altKey || ignored(event)) return;

            if (event.key === 'Escape' && !event.ctrlKey && !event.metaKey) {
                ref.current.clear();

                return;
            }

            if (!(event.ctrlKey || event.metaKey) || event.shiftKey) return;
            const key = event.key.toLowerCase();
            // Texte sélectionné dans la page : Ctrl+C et Ctrl+X copient ce texte, comme d'habitude.
            if ((key === 'c' || key === 'x') && window.getSelection()?.toString()) return;
            const action = key === 'c' ? ref.current.copy : key === 'x' ? ref.current.cut : key === 'v' ? ref.current.paste : null;

            if (action) {
                event.preventDefault();
                action();
            }
        };

        document.addEventListener('keydown', onKeyDown);

        return () => document.removeEventListener('keydown', onKeyDown);
    }, []);
}

/** Rappel du presse-papiers : ce qui est copié ou coupé, et où le coller. */
export function ClipboardBar({ clip, canPasteHere, onClear }: { clip: ClipboardState; canPasteHere: boolean; onClear: () => void }) {
    const Icon = clip.mode === 'cut' ? Scissors : Copy;
    const n = clipboardCount(clip);

    return (
        <div role="status" className="mb-3 flex flex-wrap items-center gap-2 rounded-[10px] border border-contour bg-sable px-3 py-2 text-[12.5px] text-or-brun">
            <Icon aria-hidden="true" className="size-3.5 shrink-0" />
            <span>
                <b>{elements(n)}</b> {clip.mode === 'cut' ? (n > 1 ? 'coupés' : 'coupé') : n > 1 ? 'copiés' : 'copié'}.{' '}
                {canPasteHere ? (
                    <>
                        <kbd className="rounded border border-contour bg-white px-1 font-sans text-[11px]">{MOD}+V</kbd> pour {clip.mode === 'cut' ? 'les déplacer' : 'les coller'} ici.
                    </>
                ) : (
                    'Ouvrez le dossier de destination, puis collez.'
                )}
            </span>
            <span className="flex-1" />
            <button type="button" onClick={onClear} className="rounded-md px-2 py-0.5 text-[12px] font-semibold hover:bg-white/70">
                Vider <span className="text-ink-3">(Échap)</span>
            </button>
        </div>
    );
}

/** Motif commun quand des documents validés sont coupés puis collés (décision L3). */
export function PasteReasonDialog({
    open,
    loading,
    error,
    onConfirm,
    onClose,
}: {
    open: boolean;
    loading: boolean;
    error: string | null;
    onConfirm: (reason: string) => void;
    onClose: () => void;
}) {
    const [reason, setReason] = useState('');

    useEffect(() => {
        if (open) setReason('');
    }, [open]);

    return (
        <Modal
            open={open}
            onClose={onClose}
            icon={ClipboardPaste}
            title="Motif du déplacement"
            subtitle="Documents validés"
            footer={
                <>
                    <Button variant="secondary" onClick={onClose} disabled={loading}>
                        Annuler
                    </Button>
                    <Button onClick={() => onConfirm(reason)} loading={loading} disabled={reason.trim().length < 10}>
                        Coller
                    </Button>
                </>
            }
        >
            {error && <FormAlert tone="error">{error}</FormAlert>}
            <label className="block">
                <span className="mb-[5px] block text-xs font-semibold text-ink-2">Les éléments coupés contiennent des documents validés : indiquez le motif du déplacement.</span>
                <textarea
                    value={reason}
                    maxLength={300}
                    data-autofocus
                    onChange={(event) => setReason(event.target.value)}
                    placeholder="10 caractères au moins, inscrit au journal"
                    className="min-h-[64px] w-full rounded-[9px] border border-line bg-white px-3 py-2 text-[13.5px] placeholder:text-ink-3 focus:border-or focus:outline-none"
                />
            </label>
        </Modal>
    );
}
