import { ArrowLeft, ArrowRightLeft, ChevronRight, Folder, FolderPlus, LayoutGrid, List, Pencil, Search, Trash2, Upload, Users } from 'lucide-react';

import { useEffect, useMemo, useState, type DragEvent } from 'react';
import { useSearchParams } from 'react-router';

import { apiErrorMessage } from '@/api/client';
import { folderLabel, type BulkResult, type ExplorerDocument, type ExplorerFolder, type PasteMode, type PastePayload, type Space } from '@/api/explorer';
import { FormAlert } from '@/components/form/FormAlert';
import { Button } from '@/components/ui/Button';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { useToast } from '@/components/ui/Toast';
import { BulkBar, BulkResultDialog, BulkTrashDialog, ZipDialog } from '@/features/explorer/BulkDialogs';
import { ClipboardBar, elements, MOD, PasteReasonDialog, useClipboardShortcuts, type ClipboardState } from '@/features/explorer/Clipboard';
import { isEnterprise, useCurrentUser } from '@/features/auth/useAuth';
import { DepositDialog, type DepositPreset } from '@/features/explorer/DepositDialog';
import { DocumentDetail } from '@/features/explorer/DocumentDetail';
import { DocumentsTable } from '@/features/explorer/DocumentsTable';
import { DocumentViewer } from '@/features/explorer/DocumentViewer';
import { ClientCard, DocumentsGrid, FolderCard, GRID } from '@/features/explorer/ExplorerCards';
import { FolderNameDialog, PickFolderDialog, type NameRequest, type PickRequest } from '@/features/explorer/FolderDialogs';
import { FolderMenu, type FolderAction } from '@/features/explorer/FolderMenu';
import { DeleteDocumentDialog, TrashDialog } from '@/features/explorer/TrashDialogs';
import { ancestors, buildIndex, height } from '@/features/explorer/tree';
import { useAddVersion, useBulkAction, useUpdateMetadata, useExplorerClients, useFolderDocuments, useFolderMutations, useMoveDocument, usePaste, usePrefetchFolder, useSearchDocuments, useTrashMutations, useTree } from '@/features/explorer/useExplorer';
import { MetadataDialog } from '@/features/explorer/MetadataDialog';
import { ShareDialog } from '@/features/explorer/ShareDialog';
import { NewVersionDialog } from '@/features/explorer/VersionDialogs';
import { ReviewDialog } from '@/features/validations/ReviewDialog';
import { serverFieldErrors } from '@/lib/serverErrors';
import { useDebouncedValue } from '@/lib/useDebouncedValue';

const card = 'rounded-xl border border-line-soft bg-white shadow-[0_1px_2px_rgba(26,26,26,0.05),0_2px_8px_-4px_rgba(26,26,26,0.08)]';

function errorText(error: unknown): string {
    const fields = serverFieldErrors(error);

    return fields ? Object.values(fields)[0]! : apiErrorMessage(error);
}

const normalize = (value: string) =>
    value
        .normalize('NFD')
        .replace(/[̀-ͯ]/g, '')
        .toLowerCase();

/** Affichage des documents : en cartes (par défaut) ou en liste détaillée ; mémorisé sur le poste. */
type View = 'cartes' | 'liste';
const VIEW_KEY = 'ged.explorer.view';

/** Emplacement ouvert : client (Espace Clients) et dossier ; null pour la racine. */
type Place = { clientId: number | null; folderId: number | null };

function SectionTitle({ children, count }: { children: string; count?: number }) {
    return (
        <h3 className="mb-2.5 flex items-center gap-2 text-[11px] font-bold tracking-[1px] text-ink-3 uppercase">
            {children}
            {count !== undefined && <span className="rounded-full bg-[#f1ede2] px-[7px] py-px text-[10.5px] tracking-normal text-[#5f5949] tabular-nums">{count}</span>}
        </h3>
    );
}

/**
 * Explorateur documentaire (série 2, point 19) : à la manière d'un explorateur de fichiers. Plus
 * d'arborescence latérale : la zone principale présente les dossiers en cartes (puis les clients,
 * dans l'Espace Clients), le contenu s'ouvre d'un clic, avec un fil d'Ariane, un bouton retour et
 * une recherche dans les dossiers et les documents. Les documents s'affichent en cartes ou en
 * liste ; fiche du document à droite, visionneuse plein écran, dépôt guidé. Ce que montre
 * l'explorateur vient du serveur, qui applique les habilitations et la confidentialité.
 */
export function ExplorerPage() {
    const toast = useToast();
    const clientsQuery = useExplorerClients();
    const clients = clientsQuery.data?.clients ?? [];
    const cabinetAvailable = clientsQuery.data?.cabinet ?? false;
    // Entreprise (02/12/2026) : un seul espace, l'espace interne (« Espace Entreprise »).
    const { data: me } = useCurrentUser();
    const enterprise = isEnterprise(me);
    const internalLabel = me?.company?.internal_space_label ?? 'Espace Cabinet';

    // Ouverture directe sur un client et un dossier (ex. « Ouvrir » depuis les Dossiers permanents).
    const [searchParams] = useSearchParams();
    const paramId = (key: string) => (Number(searchParams.get(key)) > 0 ? Number(searchParams.get(key)) : null);
    const [space, setSpace] = useState<Space>(() => (enterprise || searchParams.get('space') === 'cabinet' ? 'cabinet' : 'client'));
    // Document demandé dans l'adresse (recherche globale) : sa fiche s'ouvre une fois la liste chargée.
    const [pendingDocument, setPendingDocument] = useState<number | null>(() => paramId('document'));
    const [clientId, setClientId] = useState<number | null>(() => paramId('client'));
    const [folderId, setFolderId] = useState<number | null>(() => paramId('folder'));
    // Emplacements précédents (bouton « Retour »), comme dans un explorateur de fichiers.
    const [history, setHistory] = useState<Place[]>([]);
    const [view, setView] = useState<View>(() => (window.localStorage.getItem(VIEW_KEY) === 'liste' ? 'liste' : 'cartes'));
    const [selected, setSelected] = useState<ExplorerDocument | null>(null);
    const [viewing, setViewing] = useState<ExplorerDocument | null>(null);
    const [query, setQuery] = useState('');
    const [deposit, setDeposit] = useState<DepositPreset | null>(null);
    const [nameRequest, setNameRequest] = useState<NameRequest | null>(null);
    const [pick, setPick] = useState<(PickRequest & { kind: 'folder' | 'document' | 'bulk'; id: number }) | null>(null);
    const [toDelete, setToDelete] = useState<ExplorerFolder | null>(null);
    const [dialogError, setDialogError] = useState<string | null>(null);
    const [over, setOver] = useState(false);
    const [toTrash, setToTrash] = useState<ExplorerDocument | null>(null);
    const [trashOpen, setTrashOpen] = useState(false);
    const [trashError, setTrashError] = useState<string | null>(null);
    const [versionOf, setVersionOf] = useState<ExplorerDocument | null>(null);
    const [versionError, setVersionError] = useState<string | null>(null);
    const [reviewing, setReviewing] = useState<ExplorerDocument | null>(null);
    const [editing, setEditing] = useState<ExplorerDocument | null>(null);
    const [sharing, setSharing] = useState<ExplorerDocument | null>(null);
    const [editError, setEditError] = useState<string | null>(null);
    const updateMetadata = useUpdateMetadata();
    // Sélection multiple (étape 2, B1) : limitée à la liste affichée, vidée à chaque changement de dossier.
    const [checked, setChecked] = useState<Set<number>>(new Set());
    const [zipIds, setZipIds] = useState<number[] | null>(null);
    const [bulkTrash, setBulkTrash] = useState(false);
    const [bulkSubmit, setBulkSubmit] = useState(false);
    const [bulkError, setBulkError] = useState<string | null>(null);
    const [bulkResult, setBulkResult] = useState<BulkResult | null>(null);
    const bulk = useBulkAction();
    // Copier, couper, coller (08/12/2026) : dossiers cochés, presse-papiers et motif demandé au collage.
    const [checkedFolders, setCheckedFolders] = useState<Set<number>>(new Set());
    const [clip, setClip] = useState<ClipboardState | null>(null);
    const [pasteReason, setPasteReason] = useState<PastePayload | null>(null);
    const [pasteError, setPasteError] = useState<string | null>(null);
    const paste = usePaste();
    const prefetchFolder = usePrefetchFolder();

    const tree = useTree(space, space === 'client' ? clientId : null);
    const index = useMemo(() => buildIndex(tree.data?.folders ?? []), [tree.data]);
    const meta = tree.data?.meta;
    const folder = folderId !== null ? index.byId.get(folderId) : undefined;
    const roots = index.children.get(null) ?? [];
    // L'Espace Clients s'ouvre sur la liste des clients ; un client ouvert a pour racine son dossier.
    const clientRoot = space === 'client' && clientId !== null ? roots[0] : undefined;
    const current = folder ?? clientRoot;
    const children = current ? (index.children.get(current.id) ?? []) : space === 'cabinet' ? roots : [];
    const atClients = space === 'client' && clientId === null;

    const documents = useFolderDocuments(current && current.kind !== 'client' ? current.id : null);

    useEffect(() => {
        if (pendingDocument === null || !documents.data) return;
        const found = documents.data.find((d) => d.id === pendingDocument);
        if (found) setSelected(found);
        setPendingDocument(null);
    }, [documents.data, pendingDocument]);
    // Recherche envoyée après une pause de saisie (300 ms), pas à chaque frappe.
    const debouncedQuery = useDebouncedValue(query.trim(), 300);
    const search = useSearchDocuments(space, space === 'client' ? clientId : null, debouncedQuery);
    const client = clients.find((c) => c.id === clientId);
    const mutations = useFolderMutations();
    const moveDoc = useMoveDocument();
    const trashMutations = useTrashMutations();
    const addVersion = useAddVersion();

    const reset = () => {
        setSelected(null);
        setChecked(new Set());
        setCheckedFolders(new Set());
        setQuery('');
    };

    /** Ouvre un emplacement ; l'emplacement quitté rejoint l'historique du bouton « Retour ». */
    const go = (next: Place) => {
        if (next.clientId === clientId && next.folderId === folderId) return reset();
        setHistory((prev) => [...prev, { clientId, folderId }].slice(-50));
        setClientId(next.clientId);
        setFolderId(next.folderId);
        reset();
    };

    const open = (id: number | null) => go({ clientId, folderId: id });

    const back = () => {
        const previous = history[history.length - 1];
        if (!previous) return;
        setHistory((prev) => prev.slice(0, -1));
        setClientId(previous.clientId);
        setFolderId(previous.folderId);
        reset();
    };

    const switchSpace = (next: Space) => {
        setSpace(next);
        setFolderId(null);
        setHistory([]);
        reset();
    };

    const changeView = (next: View) => {
        setView(next);
        window.localStorage.setItem(VIEW_KEY, next);
    };

    const startDeposit = (files: File[] = [], target: ExplorerFolder | undefined = current) =>
        setDeposit({ space, clientId: space === 'client' ? clientId : null, folderId: target && target.kind !== 'client' ? target.id : null, files });

    const onFolderAction = (target: ExplorerFolder, action: FolderAction) => {
        setDialogError(null);
        if (action === 'upload') {
            open(target.id);
            startDeposit([], target);
        } else if (action === 'add') {
            setNameRequest({
                mode: 'create',
                folderId: target.id,
                title: 'Nouveau sous-dossier',
                text: `Dans « ${folderLabel(target)} ». Exemple : un dossier par compte bancaire, par fournisseur ou par trimestre.`,
                value: '',
            });
        } else if (action === 'rename') {
            setNameRequest({
                mode: 'rename',
                folderId: target.id,
                title: 'Renommer le dossier',
                text: target.custom
                    ? 'Le nouveau nom s\'applique immédiatement pour toute l\'équipe.'
                    : space === 'client'
                      ? `Dossier issu du modèle : le nouveau nom s'applique à ${client?.name ?? 'ce client'} uniquement.`
                      : `Rubrique de l'${internalLabel}.`,
                value: target.name,
            });
        } else if (action === 'move') {
            const h = height(index, target.id);
            setPick({
                kind: 'folder',
                id: target.id,
                title: `Déplacer « ${target.name} »`,
                text: 'Les documents et sous-dossiers suivent ; la visibilité et les restrictions deviennent celles du nouveau dossier parent.',
                reason: (id) => {
                    const dest = index.byId.get(id)!;
                    if (id === target.id || ancestors(index, id).some((a) => a.id === target.id)) return 'Ce dossier';
                    if (id === target.parent_id) return 'Emplacement actuel';
                    if (dest.kind === 'inbox' || dest.read_only) return 'Indisponible';
                    if (dest.level + 1 + h > (meta?.max_level ?? 4)) return 'Profondeur max.';
                    if ((index.children.get(id) ?? []).some((c) => c.name.toLowerCase() === target.name.toLowerCase())) return 'Nom déjà utilisé';

                    return null;
                },
            });
        } else if (action === 'delete') {
            setToDelete(target);
        }
    };

    const submitName = (name: string) => {
        if (!nameRequest) return;
        const done = (message: string) => {
            setNameRequest(null);
            toast({ tone: 'success', title: message, message: name });
        };
        const onError = (error: unknown) => setDialogError(errorText(error));

        if (nameRequest.mode === 'create') {
            const parentId = nameRequest.folderId;
            mutations.create.mutate({ parentId, name }, { onSuccess: () => done(parentId === null ? 'Rubrique créée' : 'Dossier créé'), onError });
        } else if (nameRequest.folderId !== null) {
            mutations.rename.mutate({ id: nameRequest.folderId, name }, { onSuccess: () => done('Dossier renommé'), onError });
        }
    };

    const submitPick = (destinationId: number, motive?: string) => {
        if (!pick) return;
        const onError = (error: unknown) => setDialogError(errorText(error));
        const label = ancestors(index, destinationId).map(folderLabel).join(' › ');

        if (pick.kind === 'bulk') {
            bulk.mutate(
                { action: 'move', ids: [...checked], destinationId, reason: motive },
                { onSuccess: (result) => { setPick(null); bulkDone(result); }, onError },
            );
        } else if (pick.kind === 'folder') {
            mutations.move.mutate(
                { id: pick.id, destinationId },
                { onSuccess: () => { setPick(null); open(destinationId); toast({ tone: 'success', title: 'Dossier déplacé', message: label }); }, onError },
            );
        } else {
            moveDoc.mutate(
                { id: pick.id, destinationId, reason: motive },
                { onSuccess: () => { setPick(null); open(destinationId); toast({ tone: 'success', title: 'Document déplacé', message: label }); }, onError },
            );
        }
    };

    const moveSelected = () => {
        if (!selected) return;
        setDialogError(null);
        setPick({
            kind: 'document',
            id: selected.id,
            title: 'Déplacer le document',
            text: selected.name,
            reasonRequired: Boolean(selected.can.reason_required),
            reason: (id) => {
                const dest = index.byId.get(id)!;
                if (id === selected.folder_id) return 'Emplacement actuel';

                return dest.accepts_documents ? null : '';
            },
        });
    };

    const searching = query.trim().length >= 2;
    const listed = (searching ? search.data : documents.data) ?? [];
    const checkedDocs = listed.filter((d) => checked.has(d.id));
    const bulkCan = {
        download: checkedDocs.some((d) => d.can.download),
        move: checkedDocs.some((d) => d.can.move),
        submit: checkedDocs.some((d) => Boolean(d.can.submit)),
        delete: checkedDocs.some((d) => Boolean(d.can.delete)),
    };
    const onCheck = (ids: number[], on: boolean) =>
        setChecked((prev) => {
            const next = new Set(prev);
            ids.forEach((id) => (on ? next.add(id) : next.delete(id)));

            return next;
        });

    const checkedFolderList = [...checkedFolders].map((id) => index.byId.get(id)).filter((f): f is ExplorerFolder => f !== undefined);
    const selectionCount = checkedDocs.length + checkedFolderList.length;
    const onCheckFolder = (id: number, on: boolean) =>
        setCheckedFolders((prev) => {
            const next = new Set(prev);
            if (on) next.add(id);
            else next.delete(id);

            return next;
        });
    const clearSelection = () => {
        setChecked(new Set());
        setCheckedFolders(new Set());
    };
    const cutDocuments = new Set(clip?.mode === 'cut' ? clip.documents.map((d) => d.id) : []);
    const cutFolders = new Set(clip?.mode === 'cut' ? clip.folders.map((f) => f.id) : []);
    // On colle dans le dossier ouvert, du même espace (et du même client) que les éléments copiés.
    const pasteTarget = !searching && current && current.kind !== 'client' ? current : undefined;
    const sameSpace = clip !== null && clip.space === space && (space === 'cabinet' || clip.clientId === clientId);
    const canPasteHere = Boolean(clip && pasteTarget && sameSpace);

    /** Ctrl+C ou Ctrl+X : éléments cochés, sinon le document dont la fiche est ouverte. */
    const take = (mode: PasteMode) => {
        const docs = selectionCount > 0 ? checkedDocs : selected ? [selected] : [];
        const folders = selectionCount > 0 ? checkedFolderList : [];
        if (docs.length + folders.length === 0) {
            toast({ tone: 'info', title: 'Aucun élément sélectionné', message: `Cochez des documents ou des dossiers ajoutés, puis ${MOD}+${mode === 'cut' ? 'X' : 'C'}.` });

            return;
        }

        const allowed = (can: { copy?: boolean; move: boolean }) => (mode === 'copy' ? Boolean(can.copy) : can.move);
        const okDocs = docs.filter((d) => allowed(d.can));
        const okFolders = folders.filter((f) => allowed(f.can));
        const refused = docs.length + folders.length - okDocs.length - okFolders.length;
        if (okDocs.length + okFolders.length === 0) {
            toast({ tone: 'error', title: mode === 'cut' ? 'Impossible de couper' : 'Impossible de copier', message: `Vous n'avez pas le droit de ${mode === 'cut' ? 'déplacer' : 'copier'} ${docs.length + folders.length > 1 ? 'ces éléments' : 'cet élément'}.` });

            return;
        }

        // Recherche dans tous les clients : un seul client à la fois.
        const owners = new Set(okDocs.map((d) => d.client?.id ?? clientId));
        if (space === 'client' && owners.size > 1) {
            toast({ tone: 'error', title: 'Plusieurs clients sélectionnés', message: "Copiez ou coupez les documents d'un seul client à la fois." });

            return;
        }

        const n = okDocs.length + okFolders.length;
        setClip({
            mode,
            space,
            clientId: space === 'client' ? ([...owners][0] ?? clientId) : null,
            documents: okDocs.map((d) => ({ id: d.id, name: d.name })),
            folders: okFolders.map((f) => ({ id: f.id, name: folderLabel(f) })),
        });
        toast({
            tone: 'success',
            title: `${elements(n)} ${mode === 'cut' ? (n > 1 ? 'coupés' : 'coupé') : n > 1 ? 'copiés' : 'copié'}`,
            message: refused > 0 ? `${elements(refused)} ignoré${refused > 1 ? 's' : ''} : droit insuffisant.` : `Ouvrez le dossier de destination, puis ${MOD}+V.`,
        });
    };

    const runPaste = (payload: PastePayload, destination: ExplorerFolder) => {
        setPasteError(null);
        paste.mutate(payload, {
            onSuccess: (result) => {
                setPasteReason(null);
                if (payload.mode === 'cut') setClip(null);
                clearSelection();
                if (selected && payload.mode === 'cut' && result.done.some((d) => d.type === 'document' && d.id === selected.id)) setSelected(null);
                if (result.skipped.length > 0) setBulkResult(result);
                else toast({ tone: 'success', title: result.message, message: `Dans « ${folderLabel(destination)} »` });
            },
            onError: (error) => {
                // Documents validés coupés : le motif est demandé, puis le collage relancé.
                if (serverFieldErrors(error)?.reason && payload.reason === undefined) return setPasteReason(payload);
                if (payload.reason !== undefined) return setPasteError(errorText(error));
                toast({ tone: 'error', title: 'Collage impossible', message: errorText(error) });
            },
        });
    };

    /** Ctrl+V : colle dans le dossier ouvert. */
    const doPaste = () => {
        if (!clip || paste.isPending) return;
        if (!pasteTarget) {
            toast({ tone: 'info', title: 'Collage impossible ici', message: 'Ouvrez le dossier dans lequel coller.' });

            return;
        }
        if (!sameSpace) {
            toast({
                tone: 'error',
                title: 'Collage impossible ici',
                message: enterprise ? `Les éléments se collent dans l'${internalLabel}.` : `On colle dans le même dossier client, ou dans l'${internalLabel}, que les éléments ${clip.mode === 'cut' ? 'coupés' : 'copiés'}.`,
            });

            return;
        }

        runPaste({ mode: clip.mode, destinationId: pasteTarget.id, documents: clip.documents.map((d) => d.id), folders: clip.folders.map((f) => f.id) }, pasteTarget);
    };

    useClipboardShortcuts({ copy: () => take('copy'), cut: () => take('cut'), paste: doPaste, clear: () => setClip(null) });

    /** Bilan d'une action groupée : message si tout est passé, détail des documents ignorés sinon. */
    function bulkDone(result: BulkResult) {
        clearSelection();
        if (selected && result.done.some((d) => d.id === selected.id)) setSelected(null);
        if (result.skipped.length > 0) setBulkResult(result);
        else toast({ tone: 'success', title: result.message, message: '' });
    }

    const moveChecked = () => {
        setDialogError(null);
        setPick({
            kind: 'bulk',
            id: 0,
            title: `Déplacer ${checkedDocs.length} document${checkedDocs.length > 1 ? 's' : ''}`,
            text: enterprise
                ? `Dans un autre dossier de l'${internalLabel}. Les documents que vous ne pouvez pas déplacer sont ignorés et listés.`
                : "Dans le même dossier client ou dans l'Espace Cabinet. Les documents que vous ne pouvez pas déplacer sont ignorés et listés.",
            reasonRequired: checkedDocs.some((d) => d.can.move && Boolean(d.can.reason_required)),
            reason: (id) => (index.byId.get(id)!.accepts_documents ? null : ''),
        });
    };

    const onDrop = (event: DragEvent) => {
        event.preventDefault();
        setOver(false);
        if (event.dataTransfer.files.length) startDeposit(Array.from(event.dataTransfer.files));
    };

    const spaceLabel = space === 'client' ? 'Espace Clients' : internalLabel;
    /** Emplacement d'un document ; hors de l'arborescence chargée (recherche dans tous les clients) : son client. */
    const folderPath = (id: number, doc?: ExplorerDocument | null) =>
        index.byId.has(id)
            ? [spaceLabel, ...ancestors(index, id).map((f) => (f.kind === 'client' ? (client?.name ?? f.name) : folderLabel(f)))].join(' › ')
            : [spaceLabel, doc?.client?.name].filter(Boolean).join(' › ');
    const total = current ? (index.total.get(current.id) ?? 0) : roots.reduce((n, r) => n + (index.total.get(r.id) ?? 0), 0);
    const empty = current ? total === 0 && children.length === 0 : false;
    const canUpload = meta?.can_upload ?? false;
    const crumbs = current ? ancestors(index, current.id) : [];
    const title = current ? (current.kind === 'client' ? (client?.name ?? current.name) : folderLabel(current)) : spaceLabel;
    const loadingTree = (tree.isPending && (space === 'cabinet' || clientId !== null)) || (space === 'client' && clientsQuery.isPending);

    // Recherche dans les dossiers de l'arborescence chargée (déjà limitée par le serveur au périmètre du compte).
    const term = normalize(query.trim());
    const folderMatches = searching
        ? [...index.byId.values()].filter((f) => f.kind !== 'client' && normalize(`${folderLabel(f)} ${f.name}`).includes(term)).slice(0, 24)
        : [];
    const clientMatches = searching && atClients ? clients.filter((c) => normalize(`${c.name} ${c.code}`).includes(term)) : [];

    /** Document trouvé hors du client ouvert : on ouvre son dossier, sa fiche s'affiche. */
    const selectDocument = (doc: ExplorerDocument) => {
        if (index.byId.has(doc.folder_id)) return setSelected(doc);
        go({ clientId: doc.client?.id ?? clientId, folderId: doc.folder_id });
        setPendingDocument(doc.id);
    };

    let banner: { tone: 'gold' | 'red' | 'grey'; text: string } | null = null;
    if (current?.kind === 'client') banner = { tone: 'gold', text: 'Arborescence générée depuis le modèle du cabinet. Vous pouvez ajouter vos propres sous-dossiers dans chaque rubrique.' };
    if (current?.kind === 'inbox') banner = { tone: 'gold', text: 'Documents déposés sans rubrique : à classer par le collaborateur en charge du dossier.' };
    if (current?.model_key === 'cab/shr') banner = { tone: 'gold', text: "Partagés avec tous : visible par tous les membres de l'organisation. N'y placez aucun document confidentiel." };
    if (current?.access_level === 'restreint')
        banner = { tone: 'red', text: "Rubrique confidentielle : visible seulement par l'Administrateur, la Direction, le Responsable GED et les comptes habilités. Chaque consultation et chaque téléchargement sont journalisés." };
    if (current?.restricted) banner = { tone: 'red', text: 'Accès restreint : réservé aux comptes habilités. Chaque consultation et chaque téléchargement sont journalisés.' };
    if (current?.custom && !banner) banner = { tone: 'grey', text: `Sous-dossier ajouté par le cabinet. Il hérite de la visibilité de « ${current.parent_id ? folderLabel(index.byId.get(current.parent_id)!) : ''} ».` };
    if (current?.read_only) banner = { tone: 'grey', text: 'Exercice clôturé : dossier en lecture seule.' };

    const listError = clientsQuery.isError ? clientsQuery.error : tree.isError ? tree.error : null;

    const folderCard = (child: ExplorerFolder, path?: string) => {
        const count = index.total.get(child.id) ?? 0;
        const kids = (index.children.get(child.id) ?? []).length;

        return (
            <FolderCard
                key={child.id}
                folder={child}
                subfolders={kids}
                documents={count}
                path={path}
                onOpen={() => open(child.id)}
                onPrefetch={() => prefetchFolder(child.id)}
                checked={checkedFolders.has(child.id)}
                onCheck={child.custom && (child.can.copy || child.can.move) ? (on) => onCheckFolder(child.id, on) : undefined}
                dimmed={cutFolders.has(child.id)}
                menu={<FolderMenu folder={child} canUpload={canUpload} empty={count === 0 && kids === 0} onAction={(action) => onFolderAction(child, action)} />}
            />
        );
    };

    const documentsView = (list: ExplorerDocument[], withPaths: boolean) =>
        view === 'cartes' ? (
            <DocumentsGrid
                documents={list}
                selectedId={selected?.id ?? null}
                checked={checked}
                onCheck={onCheck}
                paths={withPaths ? (doc) => folderPath(doc.folder_id, doc) : undefined}
                onSelect={selectDocument}
                onView={setViewing}
                cut={cutDocuments}
            />
        ) : (
            <DocumentsTable
                documents={list}
                checked={checked}
                onCheck={onCheck}
                selectedId={selected?.id ?? null}
                compact={selected !== null}
                folderLabels={withPaths ? new Map(list.map((d) => [d.folder_id, folderPath(d.folder_id, d)])) : undefined}
                onSelect={selectDocument}
                onView={setViewing}
                cut={cutDocuments}
            />
        );

    return (
        <div>
            <div className="mb-4 flex flex-wrap items-start justify-between gap-4">
                <div>
                    <h1 className="text-[21px] font-extrabold tracking-[-0.2px]">Explorateur documentaire</h1>
                    <p className="mt-[3px] max-w-[640px] text-[13px] text-ink-2">Dossiers des clients et gestion interne du cabinet, dépôt guidé et classement.</p>
                </div>
                {!atClients && (
                    <Button variant="secondary" onClick={() => { setTrashError(null); setTrashOpen(true); }} icon={<Trash2 aria-hidden="true" className="size-4" />}>
                        Corbeille
                    </Button>
                )}
            </div>

            <div role="tablist" aria-label="Espaces" className="mb-4 flex gap-1 overflow-x-auto overflow-y-hidden border-b border-line">
                {(
                    [
                        ...(enterprise ? [] : [['client', 'Espace Clients', clients.length] as const]),
                        ...(cabinetAvailable ? [['cabinet', internalLabel, undefined] as const] : []),
                    ] as const
                ).map(([key, label, count]) => (
                    <button
                        key={key}
                        type="button"
                        role="tab"
                        aria-selected={space === key}
                        onClick={() => switchSpace(key)}
                        className={`-mb-px flex items-center gap-2 border-b-2 px-3.5 py-2.5 text-[13px] font-semibold whitespace-nowrap transition-colors ${space === key ? 'border-or text-ebene' : 'border-transparent text-ink-3 hover:text-ink'}`}
                    >
                        {label}
                        {count !== undefined && (
                            <span className={`rounded-full px-[7px] py-px text-[11px] tabular-nums ${space === key ? 'bg-ebene text-or-clair' : 'bg-[#f1ede2] text-[#5f5949]'}`}>{count}</span>
                        )}
                    </button>
                ))}
            </div>

            {listError && <FormAlert tone="error">{apiErrorMessage(listError)}</FormAlert>}

            {space === 'client' && clientsQuery.data && clients.length === 0 ? (
                <div className={`${card} px-6 py-12 text-center`}>
                    <h2 className="text-[15px] font-bold">Aucun client dans votre périmètre</h2>
                    <p className="mx-auto mt-1 max-w-md text-[12.5px] text-ink-2">Les dossiers apparaissent ici dès qu'un client est créé dans le module Clients et rattaché à votre département.</p>
                </div>
            ) : (
                <div className={`${card} flex min-h-[620px] flex-col overflow-hidden lg:h-[calc(100vh-250px)] xl:flex-row`}>
                    <section aria-label="Contenu de l'explorateur" className="flex min-h-0 min-w-0 flex-1 flex-col">
                        <div className="flex flex-wrap items-center gap-2 border-b border-line-soft bg-[#fffefa] px-4 py-2.5">
                            <button
                                type="button"
                                onClick={back}
                                disabled={history.length === 0}
                                aria-label="Retour au dossier précédent"
                                title="Retour"
                                className="inline-flex size-8 shrink-0 items-center justify-center rounded-lg border border-line bg-white text-ink-2 hover:border-or hover:text-or-brun disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:border-line disabled:hover:text-ink-2"
                            >
                                <ArrowLeft aria-hidden="true" className="size-4" />
                            </button>
                            <nav aria-label="Fil du dossier" className="flex min-w-0 flex-1 flex-wrap items-center gap-0.5 text-[12.5px] text-ink-3">
                                <button
                                    type="button"
                                    onClick={() => go({ clientId: space === 'client' ? null : clientId, folderId: null })}
                                    aria-current={!current && !searching ? 'page' : undefined}
                                    className={`rounded px-1.5 py-0.5 hover:bg-sable hover:text-ink ${!current ? 'font-bold text-ebene' : ''}`}
                                >
                                    {spaceLabel}
                                </button>
                                {crumbs.map((f, i) => {
                                    const last = i === crumbs.length - 1;

                                    return (
                                        <span key={f.id} className="flex min-w-0 items-center gap-0.5">
                                            <ChevronRight aria-hidden="true" className="size-3 shrink-0 text-contour" />
                                            <button
                                                type="button"
                                                onClick={() => open(f.kind === 'client' ? null : f.id)}
                                                aria-current={last && !searching ? 'page' : undefined}
                                                className={`truncate rounded px-1.5 py-0.5 hover:bg-sable hover:text-ink ${last ? 'font-bold text-ebene' : ''}`}
                                            >
                                                {f.kind === 'client' ? (client?.name ?? f.name) : folderLabel(f)}
                                            </button>
                                        </span>
                                    );
                                })}
                            </nav>
                            <div className="relative w-full sm:w-72">
                                <Search aria-hidden="true" className="pointer-events-none absolute top-1/2 left-[11px] size-[14px] -translate-y-1/2 text-ink-3" />
                                <input
                                    type="search"
                                    value={query}
                                    onChange={(event) => { setQuery(event.target.value); setSelected(null); setChecked(new Set()); }}
                                    placeholder={atClients ? 'Rechercher un client ou un document' : `Rechercher dans ${current ? `« ${title} »` : `l'${internalLabel}`}`}
                                    aria-label="Rechercher des dossiers et des documents"
                                    className="h-8 w-full rounded-[8px] border border-line bg-white pr-3 pl-[32px] text-[13px] placeholder:text-ink-3 focus:border-or focus:shadow-[0_0_0_3px_rgba(201,162,39,0.14)] focus:outline-none"
                                />
                            </div>
                            <div role="group" aria-label="Affichage des documents" className="flex rounded-lg border border-line bg-white p-0.5">
                                {(
                                    [
                                        ['cartes', 'Afficher en cartes', LayoutGrid],
                                        ['liste', 'Afficher en liste', List],
                                    ] as const
                                ).map(([key, label, Icon]) => (
                                    <button
                                        key={key}
                                        type="button"
                                        aria-label={label}
                                        aria-pressed={view === key}
                                        title={label}
                                        onClick={() => changeView(key)}
                                        className={`inline-flex size-7 items-center justify-center rounded-md ${view === key ? 'bg-ebene text-or-clair' : 'text-ink-3 hover:text-ink'}`}
                                    >
                                        <Icon aria-hidden="true" className="size-3.5" />
                                    </button>
                                ))}
                            </div>
                        </div>

                        <div className="min-h-0 flex-1 overflow-y-auto px-5 pt-4 pb-8">
                            {clip && <ClipboardBar clip={clip} canPasteHere={canPasteHere} onClear={() => setClip(null)} />}
                            {selectionCount > 0 && (
                                <BulkBar
                                    count={selectionCount}
                                    can={bulkCan}
                                    hint={`${MOD}+C copier · ${MOD}+X couper`}
                                    onZip={() => setZipIds(checkedDocs.map((d) => d.id))}
                                    onMove={moveChecked}
                                    onSubmit={() => { setBulkError(null); setBulkSubmit(true); }}
                                    onTrash={() => { setBulkError(null); setBulkTrash(true); }}
                                    onClear={clearSelection}
                                />
                            )}

                            {searching ? (
                                <>
                                    <div className="mb-4 flex items-end gap-3">
                                        <h2 className="text-[19px] font-extrabold">« {query.trim()} »</h2>
                                        <span className="text-[13px] text-ink-3">Dossiers et documents de « {current ? title : spaceLabel} »</span>
                                    </div>
                                    {clientMatches.length > 0 && (
                                        <section aria-label="Clients trouvés" className="mb-5">
                                            <SectionTitle count={clientMatches.length}>Clients</SectionTitle>
                                            <ul className={GRID}>
                                                {clientMatches.map((c) => (
                                                    <ClientCard key={c.id} client={c} onOpen={() => go({ clientId: c.id, folderId: null })} />
                                                ))}
                                            </ul>
                                        </section>
                                    )}
                                    {folderMatches.length > 0 && (
                                        <section aria-label="Dossiers trouvés" className="mb-5">
                                            <SectionTitle count={folderMatches.length}>Dossiers</SectionTitle>
                                            <ul className={GRID}>{folderMatches.map((f) => folderCard(f, f.parent_id !== null ? folderPath(f.parent_id) : spaceLabel))}</ul>
                                        </section>
                                    )}
                                    <section aria-label="Documents trouvés">
                                        <SectionTitle count={search.data?.length}>Documents</SectionTitle>
                                        {search.data && search.data.length > 0
                                            ? documentsView(search.data, true)
                                            : search.data && (
                                                  <p className="rounded-xl border border-dashed border-line p-6 text-center text-[13px] text-ink-3">
                                                      {folderMatches.length + clientMatches.length > 0 ? 'Aucun document ne correspond.' : 'Aucun dossier ni document ne correspond.'}
                                                  </p>
                                              )}
                                        {!search.data && <p className="py-4 text-[12.5px] text-ink-3" role="status">Recherche en cours</p>}
                                    </section>
                                </>
                            ) : atClients ? (
                                <>
                                    <div className="mb-4 flex items-center gap-3">
                                        <span aria-hidden="true" className="flex size-11 items-center justify-center rounded-[11px] bg-ebene text-or-clair">
                                            <Users className="size-5" />
                                        </span>
                                        <div>
                                            <h2 className="text-[19px] font-extrabold tracking-[-0.2px]">Espace Clients</h2>
                                            <p className="text-[13px] text-ink-3">{clientsQuery.isPending ? 'Chargement des clients' : `${clients.length} client${clients.length > 1 ? 's' : ''} dans votre périmètre`}</p>
                                        </div>
                                    </div>
                                    <ul aria-label="Clients" className={GRID}>
                                        {clients.map((c) => (
                                            <ClientCard key={c.id} client={c} onOpen={() => go({ clientId: c.id, folderId: null })} />
                                        ))}
                                    </ul>
                                </>
                            ) : loadingTree ? (
                                <p className="py-10 text-center text-[13px] text-ink-3" role="status">
                                    Chargement des dossiers
                                </p>
                            ) : (
                                <>
                                    <div className="mb-3.5 flex flex-wrap items-start gap-3">
                                        <span aria-hidden="true" className="flex size-11 shrink-0 items-center justify-center rounded-[11px] bg-sable text-or">
                                            <Folder className="size-[22px]" strokeWidth={1.8} />
                                        </span>
                                        <div className="min-w-0">
                                            <p className="text-[11px] font-bold tracking-[1px] text-ink-3 uppercase">Dossier ouvert</p>
                                            <h2 className="text-[19px] leading-tight font-extrabold tracking-[-0.2px] break-words">{title}</h2>
                                            <p className="text-[12.5px] text-ink-3">
                                                {children.length > 0 && `${children.length} dossier${children.length > 1 ? 's' : ''} · `}
                                                {total} document{total > 1 ? 's' : ''}
                                                {current?.kind === 'client' || !current ? ' au total' : ''}
                                            </p>
                                        </div>
                                        <div className="ml-auto flex flex-wrap gap-2">
                                            {current?.can.delete && empty && (
                                                <Button size="sm" variant="secondary" onClick={() => setToDelete(current)} icon={<Trash2 aria-hidden="true" className="size-3.5" />}>
                                                    Supprimer
                                                </Button>
                                            )}
                                            {current?.can.rename && (
                                                <Button size="sm" variant="secondary" onClick={() => onFolderAction(current, 'rename')} icon={<Pencil aria-hidden="true" className="size-3.5" />}>
                                                    Renommer
                                                </Button>
                                            )}
                                            {current?.can.move && (
                                                <Button size="sm" variant="secondary" onClick={() => onFolderAction(current, 'move')} icon={<ArrowRightLeft aria-hidden="true" className="size-3.5" />}>
                                                    Déplacer
                                                </Button>
                                            )}
                                            {current?.can.add_folder && (
                                                <Button size="sm" variant="secondary" onClick={() => onFolderAction(current, 'add')} icon={<FolderPlus aria-hidden="true" className="size-3.5" />}>
                                                    Nouveau dossier
                                                </Button>
                                            )}
                                            {space === 'cabinet' && !current && meta?.can_add_rubric && (
                                                <Button
                                                    size="sm"
                                                    variant="secondary"
                                                    onClick={() => {
                                                        setDialogError(null);
                                                        setNameRequest({
                                                            mode: 'create',
                                                            folderId: null,
                                                            title: 'Nouvelle rubrique',
                                                            text: `Rubrique de premier niveau de l'${internalLabel}, visible par toute l'organisation. Elle reçoit des documents et des sous-dossiers.`,
                                                            value: '',
                                                        });
                                                    }}
                                                    icon={<FolderPlus aria-hidden="true" className="size-3.5" />}
                                                >
                                                    Nouvelle rubrique
                                                </Button>
                                            )}
                                            {canUpload && (
                                                <Button size="sm" onClick={() => startDeposit()} icon={<Upload aria-hidden="true" className="size-3.5" />}>
                                                    Déposer
                                                </Button>
                                            )}
                                        </div>
                                    </div>

                                    {banner && (
                                        <div
                                            className={`mb-3.5 rounded-[10px] px-3 py-2.5 text-[13px] ${banner.tone === 'red' ? 'bg-danger-bg text-danger' : banner.tone === 'grey' ? 'bg-[#f1ede2] text-[#5f5949]' : 'bg-sable text-or-brun'}`}
                                        >
                                            {banner.text}
                                        </div>
                                    )}

                                    {children.length > 0 && (
                                        <section aria-label="Dossiers" className="mb-5">
                                            <SectionTitle count={children.length}>Dossiers</SectionTitle>
                                            <ul className={GRID}>{children.map((child) => folderCard(child))}</ul>
                                        </section>
                                    )}

                                    {current?.accepts_documents && canUpload && (
                                        <button
                                            type="button"
                                            onClick={() => startDeposit()}
                                            onDragOver={(event) => { event.preventDefault(); setOver(true); }}
                                            onDragLeave={() => setOver(false)}
                                            onDrop={onDrop}
                                            className={`mb-4 block w-full rounded-[10px] border-[1.5px] border-dashed p-3.5 text-center text-[13px] ${over ? 'border-or bg-sable text-or-brun' : 'border-contour bg-[#fffefa] text-ink-2'}`}
                                        >
                                            <Upload aria-hidden="true" className="mr-1 inline size-3.5 align-[-2px]" />
                                            <b className="text-ink">Glissez vos fichiers ici</b> ou cliquez pour déposer dans « {folderLabel(current)} ». Renommage automatique à l'import.
                                        </button>
                                    )}

                                    {current && current.kind !== 'client' && (
                                        <section aria-label="Documents du dossier">
                                            <SectionTitle count={documents.data?.length}>Documents</SectionTitle>
                                            {documents.isError && <FormAlert tone="error">{apiErrorMessage(documents.error)}</FormAlert>}
                                            {documents.isLoading && (
                                                <p className="py-6 text-center text-[12.5px] text-ink-3" role="status">
                                                    Chargement des documents
                                                </p>
                                            )}
                                            {documents.data && documents.data.length > 0 && documentsView(documents.data, false)}
                                            {documents.data && documents.data.length === 0 && (
                                                <p className="rounded-xl border border-dashed border-line p-6 text-center text-[13px] text-ink-3">
                                                    {children.length > 0 ? 'Aucun document directement dans ce dossier : ouvrez un sous-dossier.' : 'Aucun document dans ce dossier pour le moment.'}
                                                </p>
                                            )}
                                        </section>
                                    )}
                                    {space === 'cabinet' && !current && roots.length === 0 && (
                                        <p className="rounded-xl border border-dashed border-line p-6 text-center text-[13px] text-ink-3">Aucun dossier accessible pour le moment.</p>
                                    )}
                                </>
                            )}
                        </div>
                    </section>

                    {selected && (
                        <DocumentDetail
                            document={selected}
                            folderPath={folderPath(selected.folder_id, selected)}
                            onClose={() => setSelected(null)}
                            onView={() => setViewing(selected)}
                            onMove={moveSelected}
                            onNewVersion={() => { setVersionError(null); setVersionOf(selected); }}
                            onReview={() => setReviewing(selected)}
                            onEdit={() => {
                                setEditError(null);
                                setEditing(selected);
                            }}
                            onDelete={() => { setTrashError(null); setToTrash(selected); }}
                            onShare={() => setSharing(selected)}
                            onUpdated={setSelected}
                        />
                    )}
                </div>
            )}

            {viewing && <DocumentViewer document={viewing} onClose={() => setViewing(null)} />}

            <DeleteDocumentDialog
                document={toTrash}
                loading={trashMutations.remove.isPending}
                error={trashError}
                onClose={() => setToTrash(null)}
                onConfirm={(reason) =>
                    toTrash &&
                    trashMutations.remove.mutate(
                        { id: toTrash.id, reason },
                        {
                            onSuccess: () => {
                                toast({ tone: 'success', title: 'Document placé dans la corbeille', message: toTrash.name });
                                setToTrash(null);
                                setSelected(null);
                            },
                            onError: (error) => setTrashError(errorText(error)),
                        },
                    )
                }
            />

            <ShareDialog document={sharing} onClose={() => setSharing(null)} />

            <MetadataDialog
                document={editing}
                loading={updateMetadata.isPending}
                error={editError}
                onClose={() => setEditing(null)}
                onSubmit={(payload) =>
                    editing &&
                    updateMetadata.mutate(
                        { id: editing.id, payload },
                        {
                            onSuccess: (doc) => {
                                setEditing(null);
                                setSelected(doc);
                                toast({ tone: 'success', title: 'Informations modifiées', message: doc.name });
                            },
                            onError: (error) => setEditError(errorText(error)),
                        },
                    )
                }
            />

            <ReviewDialog
                document={reviewing}
                onClose={() => {
                    setReviewing(null);
                    // La fiche reprend le statut à jour après une décision.
                    setSelected(null);
                }}
            />

            <NewVersionDialog
                document={versionOf}
                loading={addVersion.isPending}
                error={versionError}
                onClose={() => setVersionOf(null)}
                onSubmit={(file, note) =>
                    versionOf &&
                    addVersion.mutate(
                        { id: versionOf.id, file, note },
                        {
                            onSuccess: (result) => {
                                toast({ tone: 'success', title: result.message, message: result.document.name });
                                setVersionOf(null);
                                setSelected(result.document);
                            },
                            onError: (error) => setVersionError(errorText(error)),
                        },
                    )
                }
            />

            <TrashDialog
                open={trashOpen}
                space={space}
                clientId={space === 'client' ? clientId : null}
                title={space === 'client' ? (client?.name ?? 'Client') : internalLabel}
                folderPath={(id) => ancestors(index, id).filter((f) => f.kind !== 'client').map(folderLabel).join(' › ') || 'Dossier'}
                restoringId={trashMutations.restore.isPending ? (trashMutations.restore.variables ?? null) : null}
                error={trashError}
                onClose={() => setTrashOpen(false)}
                onRestore={(doc) =>
                    trashMutations.restore.mutate(doc.id, {
                        onSuccess: (restored) => {
                            setTrashError(null);
                            toast({ tone: 'success', title: 'Document restauré', message: restored.name });
                        },
                        onError: (error) => setTrashError(errorText(error)),
                    })
                }
            />

            <DepositDialog
                preset={deposit}
                clients={clients}
                cabinetAvailable={cabinetAvailable}
                onClose={() => setDeposit(null)}
                onDone={(result) => {
                    setDeposit(null);
                    const place = { clientId: result.clientId ?? (result.space === 'client' ? clientId : null), folderId: result.folderId };
                    if (result.space === space) {
                        go(place);
                    } else {
                        // Autre espace : nouvel historique, ouvert directement sur le dossier de dépôt.
                        setSpace(result.space);
                        setHistory([]);
                        setClientId(place.clientId);
                        setFolderId(place.folderId);
                        reset();
                    }
                    toast({ tone: 'success', title: `${result.count} document(s) déposé(s)`, message: 'Rangé(s) et renommé(s) automatiquement.' });
                }}
            />

            <ZipDialog ids={zipIds} onClose={() => setZipIds(null)} />

            <BulkTrashDialog
                count={bulkTrash ? checkedDocs.length : null}
                reasonRequired={checkedDocs.some((d) => Boolean(d.can.delete) && Boolean(d.can.reason_required))}
                loading={bulk.isPending}
                error={bulkError}
                onClose={() => setBulkTrash(false)}
                onConfirm={(reason) =>
                    bulk.mutate(
                        { action: 'trash', ids: checkedDocs.map((d) => d.id), reason },
                        { onSuccess: (result) => { setBulkTrash(false); bulkDone(result); }, onError: (error) => setBulkError(errorText(error)) },
                    )
                }
            />

            <ConfirmDialog
                open={bulkSubmit}
                title={`Soumettre ${checkedDocs.length} document${checkedDocs.length > 1 ? 's' : ''} à validation ?`}
                subtitle="Brouillons de la sélection"
                confirmLabel="Soumettre"
                loading={bulk.isPending}
                onConfirm={() =>
                    bulk.mutate(
                        { action: 'submit', ids: checkedDocs.map((d) => d.id) },
                        {
                            onSuccess: (result) => { setBulkSubmit(false); bulkDone(result); },
                            onError: (error) => { setBulkSubmit(false); toast({ tone: 'error', title: 'Soumission impossible', message: errorText(error) }); },
                        },
                    )
                }
                onCancel={() => setBulkSubmit(false)}
            >
                Seuls vos brouillons sont soumis ; les valideurs du dossier sont prévenus. Les autres documents sont ignorés et listés.
            </ConfirmDialog>

            <BulkResultDialog result={bulkResult} onClose={() => setBulkResult(null)} />

            <PasteReasonDialog
                open={pasteReason !== null}
                loading={paste.isPending}
                error={pasteError}
                onClose={() => setPasteReason(null)}
                onConfirm={(reason) => pasteReason && pasteTarget && runPaste({ ...pasteReason, reason }, pasteTarget)}
            />

            <FolderNameDialog
                request={nameRequest}
                loading={mutations.create.isPending || mutations.rename.isPending}
                error={dialogError}
                onSubmit={submitName}
                onClose={() => setNameRequest(null)}
            />

            <PickFolderDialog request={pick} index={index} loading={mutations.move.isPending || moveDoc.isPending || bulk.isPending} error={dialogError} onPick={submitPick} onClose={() => setPick(null)} />

            <ConfirmDialog
                open={toDelete !== null}
                danger
                title="Supprimer ce dossier ?"
                subtitle={toDelete?.name}
                confirmLabel="Supprimer"
                loading={mutations.remove.isPending}
                onConfirm={() =>
                    toDelete &&
                    mutations.remove.mutate(toDelete.id, {
                        onSuccess: () => {
                            const parent = toDelete.parent_id;
                            setToDelete(null);
                            open(parent);
                            toast({ tone: 'success', title: 'Dossier supprimé', message: toDelete.name });
                        },
                        onError: (error) => {
                            setToDelete(null);
                            toast({ tone: 'error', title: 'Suppression impossible', message: errorText(error) });
                        },
                    })
                }
                onCancel={() => setToDelete(null)}
            >
                Le dossier est vide : il sera supprimé définitivement. Les dossiers du modèle ne se suppriment pas.
            </ConfirmDialog>
        </div>
    );
}
