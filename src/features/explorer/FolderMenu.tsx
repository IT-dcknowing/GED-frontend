import { ArrowRightLeft, Ellipsis, FolderPlus, Pencil, Trash2, Upload } from 'lucide-react';
import { useEffect, useId, useRef, useState } from 'react';

import type { ExplorerFolder } from '@/api/explorer';

export type FolderAction = 'add' | 'rename' | 'move' | 'delete' | 'upload';

/**
 * Menu « ⋯ » d'un dossier (maquette : .menu) : nouveau sous-dossier, renommer, déplacer,
 * déposer ici, supprimer. Seules les actions permises par le serveur sont proposées.
 */
export function FolderMenu({ folder, canUpload, empty, onAction }: { folder: ExplorerFolder; canUpload: boolean; empty: boolean; onAction: (action: FolderAction) => void }) {
    const [open, setOpen] = useState(false);
    const ref = useRef<HTMLDivElement>(null);
    const menuId = useId();

    useEffect(() => {
        if (!open) return;
        const close = (event: MouseEvent) => !ref.current?.contains(event.target as Node) && setOpen(false);
        const key = (event: KeyboardEvent) => event.key === 'Escape' && setOpen(false);
        document.addEventListener('mousedown', close);
        document.addEventListener('keydown', key);

        return () => {
            document.removeEventListener('mousedown', close);
            document.removeEventListener('keydown', key);
        };
    }, [open]);

    const items: { action: FolderAction; label: string; icon: typeof Pencil; disabled?: string }[] = [];
    if (folder.can.add_folder) items.push({ action: 'add', label: 'Nouveau sous-dossier', icon: FolderPlus });
    if (folder.can.rename) items.push({ action: 'rename', label: 'Renommer', icon: Pencil });
    if (folder.can.move) items.push({ action: 'move', label: 'Déplacer', icon: ArrowRightLeft });
    if (canUpload && folder.accepts_documents) items.push({ action: 'upload', label: 'Déposer ici', icon: Upload });
    if (folder.can.delete) items.push({ action: 'delete', label: 'Supprimer', icon: Trash2, disabled: empty ? undefined : 'Videz le dossier avant de le supprimer' });

    if (items.length === 0) return null;

    return (
        <div ref={ref} className="relative shrink-0" onClick={(event) => event.stopPropagation()}>
            <button
                type="button"
                aria-label={`Actions du dossier ${folder.name}`}
                aria-haspopup="menu"
                aria-expanded={open}
                aria-controls={open ? menuId : undefined}
                onClick={() => setOpen((v) => !v)}
                className="inline-flex size-[22px] items-center justify-center rounded-[5px] text-ink-3 hover:bg-white hover:text-or-brun hover:shadow-[0_0_0_1px_var(--color-line)]"
            >
                <Ellipsis aria-hidden="true" className="size-3.5" />
            </button>
            {open && (
                <div
                    id={menuId}
                    role="menu"
                    aria-label={`Actions : ${folder.name}`}
                    className="absolute top-[calc(100%+4px)] right-0 z-40 w-56 rounded-[10px] border border-line bg-white p-1.5 shadow-[0_24px_60px_-20px_rgba(26,26,26,0.35)]"
                >
                    <p className="truncate border-b border-line-soft px-2.5 pt-1 pb-1.5 text-[11px] font-semibold text-ink-2">{folder.name}</p>
                    {items.map(({ action, label, icon: Icon, disabled }) => (
                        <button
                            key={action}
                            type="button"
                            role="menuitem"
                            disabled={Boolean(disabled)}
                            title={disabled}
                            onClick={() => {
                                setOpen(false);
                                onAction(action);
                            }}
                            className={`flex w-full items-center gap-2 rounded-[7px] px-2.5 py-2 text-left text-[13px] hover:bg-sable disabled:cursor-not-allowed disabled:opacity-45 ${action === 'delete' ? 'text-danger' : 'text-ink'}`}
                        >
                            <Icon aria-hidden="true" className="size-4 shrink-0" />
                            {label}
                        </button>
                    ))}
                    {!folder.custom && folder.can.rename && (
                        <p className="px-2.5 pt-1 pb-0.5 text-[11px] leading-snug text-ink-3">Dossier du modèle : il se renomme mais ne se déplace ni ne se supprime.</p>
                    )}
                </div>
            )}
        </div>
    );
}
