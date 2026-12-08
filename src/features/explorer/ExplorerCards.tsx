import { Download, Eye, Folder, FolderLock, Inbox, Info } from 'lucide-react';
import { useId, type ReactNode } from 'react';

import { downloadUrl, folderLabel, type ExplorerClient, type ExplorerDocument, type ExplorerFolder } from '@/api/explorer';
import { FileBadge } from '@/features/explorer/DocumentsTable';
import { StatusBadge } from '@/features/validations/StatusBadge';
import { formatDate } from '@/lib/format';

/*
| Explorateur en cartes (série 2, point 19) : dossiers, clients et documents présentés en cartes,
| dans une grille qui s'adapte à la largeur. Les dossiers (fond sable, icône de dossier) se
| distinguent des documents (fond blanc, pastille du format). Le serveur décide de ce qui est
| visible et des actions permises : les cartes n'affichent que ce qu'il renvoie.
*/

export const GRID = 'grid grid-cols-[repeat(auto-fill,minmax(210px,1fr))] gap-3';

const plural = (n: number, word: string) => `${n} ${word}${n > 1 ? 's' : ''}`;

const lift = 'transition-[border-color,box-shadow,transform] duration-150 hover:-translate-y-px hover:border-or hover:shadow-[0_10px_24px_-14px_rgba(26,26,26,0.35)]';

export function FolderCard({
    folder,
    subfolders,
    documents,
    path,
    menu,
    onOpen,
    checked,
    onCheck,
    dimmed = false,
    onPrefetch,
}: {
    folder: ExplorerFolder;
    subfolders: number;
    documents: number;
    /** Emplacement du dossier (résultats de recherche). */
    path?: string;
    /** Menu des actions permises (FolderMenu). */
    menu?: ReactNode;
    onOpen: () => void;
    /** Sélection pour copier ou couper (08/12/2026) : dossiers ajoutés seulement. */
    checked?: boolean;
    onCheck?: (on: boolean) => void;
    /** Dossier coupé, en attente d'être collé. */
    dimmed?: boolean;
    /** Survol ou focus (08/12/2026) : le contenu se charge avant le clic, l'ouverture est immédiate. */
    onPrefetch?: () => void;
}) {
    const descId = useId();
    const restricted = folder.restricted || folder.access_level === 'restreint';
    const Icon = folder.kind === 'inbox' ? Inbox : restricted ? FolderLock : Folder;
    const tone = folder.kind === 'inbox' ? 'bg-sable text-or-brun' : restricted ? 'bg-danger-bg text-danger' : 'bg-sable text-or';
    const label = folderLabel(folder);

    return (
        <li
            aria-selected={onCheck ? Boolean(checked) : undefined}
            className={`group relative rounded-xl border bg-[#fffdf6] ${lift} ${checked ? 'border-or bg-sable/60' : folder.custom ? 'border-dashed border-contour' : 'border-line'} ${dimmed ? 'opacity-50' : ''}`}
        >
            <button
                type="button"
                aria-label={label}
                aria-describedby={descId}
                onClick={onOpen}
                onPointerEnter={onPrefetch}
                onFocus={onPrefetch}
                className="flex w-full items-start gap-3 rounded-xl p-3.5 text-left"
            >
                <span aria-hidden="true" className={`flex size-11 shrink-0 items-center justify-center rounded-[11px] ${tone}`}>
                    <Icon className="size-[22px]" strokeWidth={1.8} />
                </span>
                <span className="min-w-0 flex-1 pr-5">
                    <span className="block truncate text-[13.5px] leading-tight font-bold text-ebene" title={label}>
                        {label}
                    </span>
                    <span id={descId} className="mt-1 block text-[11.5px] leading-snug text-ink-3">
                        {path && <span className="mb-0.5 block truncate">{path}</span>}
                        <span className="block">
                            {subfolders > 0 ? `${plural(subfolders, 'sous-dossier')} · ` : ''}
                            {plural(documents, 'document')}
                        </span>
                        {(restricted || folder.custom || folder.read_only) && (
                            <span className="mt-1.5 flex flex-wrap gap-1">
                                {restricted && <span className="rounded-full bg-danger-bg px-1.5 text-[10.5px] font-semibold text-danger">Restreint</span>}
                                {folder.read_only && <span className="rounded-full bg-[#f1ede2] px-1.5 text-[10.5px] font-semibold text-[#5f5949]">Lecture seule</span>}
                                {folder.custom && <span className="rounded-full bg-[#f1ede2] px-1.5 text-[10.5px] font-semibold text-[#5f5949]">Ajouté</span>}
                            </span>
                        )}
                    </span>
                </span>
            </button>
            {menu && <span className="absolute top-2.5 right-2 opacity-0 group-focus-within:opacity-100 group-hover:opacity-100">{menu}</span>}
            {onCheck && (
                <input
                    type="checkbox"
                    aria-label={`Sélectionner le dossier ${label}`}
                    checked={Boolean(checked)}
                    onChange={(event) => onCheck(event.target.checked)}
                    className={`absolute right-3 bottom-3 size-[15px] cursor-pointer accent-or ${checked ? '' : 'opacity-0 group-focus-within:opacity-100 group-hover:opacity-100 focus:opacity-100'}`}
                />
            )}
        </li>
    );
}

function initials(name: string): string {
    return name
        .split(/\s+/)
        .filter(Boolean)
        .slice(0, 2)
        .map((w) => w[0]!.toUpperCase())
        .join('');
}

/** Dossier d'un client (racine de l'Espace Clients). */
export function ClientCard({ client, onOpen }: { client: ExplorerClient; onOpen: () => void }) {
    const descId = useId();

    return (
        <li className={`rounded-xl border border-line bg-[#fffdf6] ${lift}`}>
            <button type="button" aria-label={client.name} aria-describedby={descId} onClick={onOpen} className="flex w-full items-start gap-3 rounded-xl p-3.5 text-left">
                <span aria-hidden="true" className="flex size-11 shrink-0 items-center justify-center rounded-[11px] bg-ebene text-[13px] font-bold text-or-clair">
                    {initials(client.name)}
                </span>
                <span className="min-w-0 flex-1">
                    <span className="block truncate text-[13.5px] leading-tight font-bold text-ebene" title={client.name}>
                        {client.name}
                    </span>
                    <span id={descId} className="mt-1 block text-[11.5px] leading-snug text-ink-3">
                        <span className="block font-mono">{client.code}</span>
                        {client.exercises.length > 0 && <span className="block">Exercices {client.exercises.join(', ')}</span>}
                        {client.inbox_count > 0 && (
                            <span className="mt-1.5 inline-block rounded-full border border-contour bg-sable px-1.5 text-[10.5px] font-bold text-or-brun">{client.inbox_count} à classer</span>
                        )}
                    </span>
                </span>
            </button>
        </li>
    );
}

const action = 'inline-flex size-[30px] items-center justify-center rounded-[7px] text-ink-3 hover:bg-sable hover:text-or-brun';

export function DocumentCard({
    document,
    selected,
    checked,
    onCheck,
    path,
    onSelect,
    onView,
    dimmed = false,
}: {
    document: ExplorerDocument;
    selected: boolean;
    checked?: boolean;
    onCheck?: (on: boolean) => void;
    path?: string;
    onSelect: () => void;
    onView: () => void;
    /** Document coupé, en attente d'être collé. */
    dimmed?: boolean;
}) {
    const extension = document.file?.extension ?? 'pdf';

    return (
        <li
            aria-selected={selected}
            onDoubleClick={onView}
            className={`group relative flex flex-col rounded-xl border bg-white p-3 ${lift} ${selected || checked ? 'border-or bg-sable/40' : 'border-line-soft'} ${dimmed ? 'opacity-50' : ''}`}
        >
            {onCheck && (
                <input
                    type="checkbox"
                    aria-label={`Sélectionner ${document.name}`}
                    checked={Boolean(checked)}
                    onChange={(event) => onCheck(event.target.checked)}
                    className={`absolute top-2.5 left-2.5 size-[15px] cursor-pointer accent-or ${checked ? '' : 'opacity-0 group-focus-within:opacity-100 group-hover:opacity-100 focus:opacity-100'}`}
                />
            )}
            <div className="flex items-start gap-3">
                <span className="pl-5">
                    <FileBadge extension={extension} size="lg" />
                </span>
                <div className="min-w-0 flex-1">
                    <button type="button" onClick={onSelect} title={document.name} className="line-clamp-2 text-left font-mono text-[11.5px] leading-snug break-all text-ebene hover:text-or-brun">
                        {document.name}
                    </button>
                    <p className="mt-1 truncate text-[11.5px] text-ink-3">
                        <span className="font-semibold text-ink-2 uppercase">{extension}</span>
                        {document.type && ` · ${document.type.name}`}
                    </p>
                </div>
            </div>
            {path && <p className="mt-2 truncate text-[11.5px] text-ink-3" title={path}>{path}</p>}
            <div className="mt-auto flex items-center gap-1 pt-2.5">
                <span className="min-w-0 flex-1 truncate text-[11.5px] text-ink-3">Déposé le {formatDate(document.deposited_at)}</span>
                {document.status !== 'depose' && <StatusBadge document={document} />}
            </div>
            <div className="mt-2 flex items-center justify-end gap-0.5 border-t border-line-soft pt-1.5">
                <button type="button" aria-label={`Voir ${document.name}`} title="Prévisualiser" onClick={onView} className={action}>
                    <Eye aria-hidden="true" className="size-4" />
                </button>
                {document.can.download && (
                    <a href={downloadUrl(document.id)} aria-label={`Télécharger ${document.name}`} title="Télécharger" className={action}>
                        <Download aria-hidden="true" className="size-4" />
                    </a>
                )}
                <button type="button" aria-label={`Détails de ${document.name}`} title="Détails" onClick={onSelect} className={action}>
                    <Info aria-hidden="true" className="size-4" />
                </button>
            </div>
        </li>
    );
}

/** Documents d'un dossier ou d'une recherche, en cartes, avec sélection multiple. */
export function DocumentsGrid({
    documents,
    selectedId,
    checked,
    onCheck,
    paths,
    onSelect,
    onView,
    cut,
}: {
    documents: ExplorerDocument[];
    selectedId: number | null;
    checked: Set<number>;
    onCheck: (ids: number[], on: boolean) => void;
    paths?: (doc: ExplorerDocument) => string;
    onSelect: (doc: ExplorerDocument) => void;
    onView: (doc: ExplorerDocument) => void;
    /** Documents coupés (Ctrl+X), affichés en grisé. */
    cut?: Set<number>;
}) {
    const all = documents.length > 0 && documents.every((d) => checked.has(d.id));
    const some = documents.some((d) => checked.has(d.id));

    return (
        <>
            <label className="mb-2 inline-flex cursor-pointer items-center gap-2 text-[12px] text-ink-3">
                <input
                    type="checkbox"
                    aria-label="Sélectionner tous les documents affichés"
                    checked={all}
                    ref={(el) => {
                        if (el) el.indeterminate = some && !all;
                    }}
                    onChange={(event) => onCheck(documents.map((d) => d.id), event.target.checked)}
                    className="size-[15px] cursor-pointer accent-or"
                />
                Tout sélectionner
            </label>
            <ul aria-label="Documents" className={GRID}>
                {documents.map((doc) => (
                    <DocumentCard
                        key={doc.id}
                        document={doc}
                        selected={doc.id === selectedId}
                        checked={checked.has(doc.id)}
                        onCheck={(on) => onCheck([doc.id], on)}
                        path={paths?.(doc)}
                        onSelect={() => onSelect(doc)}
                        onView={() => onView(doc)}
                        dimmed={cut?.has(doc.id)}
                    />
                ))}
            </ul>
        </>
    );
}
