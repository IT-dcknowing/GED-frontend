import { ChevronRight, Lock } from 'lucide-react';

import { folderLabel, type ExplorerFolder } from '@/api/explorer';
import { FolderMenu, type FolderAction } from '@/features/explorer/FolderMenu';
import type { TreeIndex } from '@/features/explorer/tree';

type FolderTreeProps = {
    index: TreeIndex;
    selectedId: number | null;
    expanded: Set<number>;
    canUpload: boolean;
    onToggle: (id: number) => void;
    onSelect: (id: number) => void;
    onAction: (folder: ExplorerFolder, action: FolderAction) => void;
};

/** Arborescence (maquette : .tree) : code et nom, compteur, pastille « Restreint », menu « ⋯ ». */
export function FolderTree({ index, selectedId, expanded, canUpload, onToggle, onSelect, onAction }: FolderTreeProps) {
    const renderLevel = (parentId: number | null, depth: number) => {
        const folders = index.children.get(parentId) ?? [];
        if (folders.length === 0) return null;

        return (
            <ul role={depth === 0 ? 'tree' : 'group'} aria-label={depth === 0 ? 'Arborescence' : undefined} className={depth === 0 ? 'px-1.5 pt-1.5' : 'pl-3.5'}>
                {folders.map((folder) => {
                    const kids = index.children.get(folder.id) ?? [];
                    const open = expanded.has(folder.id);
                    const total = index.total.get(folder.id) ?? 0;
                    const selected = selectedId === folder.id;

                    return (
                        <li key={folder.id} role="treeitem" aria-expanded={kids.length ? open : undefined} aria-selected={selected}>
                            <div
                                className={`group flex items-center gap-1.5 rounded-md px-1.5 py-[5px] text-[13px] ${selected ? 'bg-sable font-semibold text-ebene shadow-[inset_3px_0_0_var(--color-or)]' : 'text-ink hover:bg-sable/50'}`}
                            >
                                {kids.length ? (
                                    <button
                                        type="button"
                                        aria-label={open ? `Replier ${folder.name}` : `Déplier ${folder.name}`}
                                        onClick={() => onToggle(folder.id)}
                                        className="inline-flex size-3.5 shrink-0 items-center justify-center text-ink-3"
                                    >
                                        <ChevronRight aria-hidden="true" className={`size-3.5 transition-transform ${open ? 'rotate-90' : ''}`} />
                                    </button>
                                ) : (
                                    <span className="w-3.5 shrink-0" />
                                )}
                                <button
                                    type="button"
                                    onClick={() => onSelect(folder.id)}
                                    className={`min-w-0 flex-1 truncate text-left ${folder.kind === 'inbox' ? 'font-semibold text-or-brun' : ''} ${folder.custom ? 'italic' : ''}`}
                                    title={folderLabel(folder)}
                                >
                                    {folderLabel(folder)}
                                </button>
                                {(folder.restricted || folder.access_level === 'restreint') && <Lock aria-label="Accès restreint" className="size-3 shrink-0 text-danger" />}
                                {total > 0 && <span className="shrink-0 text-[11px] text-ink-3 tabular-nums">{total}</span>}
                                <span className="opacity-0 group-focus-within:opacity-100 group-hover:opacity-100">
                                    <FolderMenu folder={folder} canUpload={canUpload} empty={total === 0 && kids.length === 0} onAction={(action) => onAction(folder, action)} />
                                </span>
                            </div>
                            {kids.length > 0 && open && renderLevel(folder.id, depth + 1)}
                        </li>
                    );
                })}
            </ul>
        );
    };

    return renderLevel(null, 0);
}
