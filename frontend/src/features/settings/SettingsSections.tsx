import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Archive, ArrowRight, Bell, Briefcase, ClipboardList, HardDrive, KeyRound, Pencil, Upload } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router';

import { apiErrorMessage } from '@/api/client';
import { formatSize } from '@/api/explorer';
import {
    ARCHIVE_DELAY_CHOICES,
    computeName,
    MAX_MB_CHOICES,
    renameCategory,
    updateSettings,
    type NamingInput,
    type SettingsOverview,
    type SettingsValues,
} from '@/api/settings';
import { FormAlert } from '@/components/form/FormAlert';
import { Select } from '@/components/form/SelectField';
import { Button } from '@/components/ui/Button';
import { Switch } from '@/components/ui/Switch';
import { useToast } from '@/components/ui/Toast';
import { LockedNote, SettingRow, SettingsCard } from '@/features/settings/SettingsCard';

const inputClass =
    'h-[38px] w-full rounded-[9px] border border-line bg-white px-3 text-[13.5px] placeholder:text-ink-3 focus:border-or focus:shadow-[0_0_0_3px_rgba(201,162,39,0.14)] focus:outline-none';
const chip = 'inline-flex h-6 items-center rounded-md px-2 font-mono text-[11px] font-semibold';

/** Enregistrement d'un groupe de réglages ; rafraîchit la vue d'ensemble. */
function useSaveSettings() {
    const client = useQueryClient();
    const toast = useToast();

    return useMutation({
        mutationFn: (changes: Partial<SettingsValues>) => updateSettings(changes),
        onSuccess: () => {
            void client.invalidateQueries({ queryKey: ['settings'] });
            toast({ tone: 'success', title: 'Paramètres enregistrés' });
        },
    });
}

/**
 * Espace de stockage (étape 2, décision B4) : espace utilisé (taille réelle des fichiers, toutes
 * versions et corbeille comprises) et quota fixé par le Super Administrateur de la plateforme.
 */
export function StorageCard({ data }: { data: SettingsOverview }) {
    const { used_bytes: used, quota_bytes: quota, percent, alert_percent: alert } = data.storage;
    const high = percent !== null && percent >= alert;

    return (
        <SettingsCard icon={HardDrive} title="Espace de stockage">
            <SettingRow title="Espace utilisé" hint="Taille réelle des fichiers, toutes versions et corbeille comprises">
                <b className="text-[13px] font-semibold whitespace-nowrap text-ink tabular-nums">{formatSize(used)}</b>
            </SettingRow>
            <SettingRow title="Quota de la compagnie" hint="Fixé par le Super Administrateur de la plateforme">
                <b className="text-[13px] font-semibold whitespace-nowrap text-ink tabular-nums">{quota === null ? 'Illimité' : formatSize(quota)}</b>
            </SettingRow>
            {quota !== null && percent !== null && (
                <div className="pt-3">
                    <div
                        role="meter"
                        aria-label="Part du quota utilisée"
                        aria-valuemin={0}
                        aria-valuemax={100}
                        aria-valuenow={percent}
                        className="h-2 overflow-hidden rounded-full bg-[#f1ede2]"
                    >
                        <div className={`h-full rounded-full ${high ? 'bg-danger' : 'bg-or'}`} style={{ width: `${Math.max(percent, 1)}%` }} />
                    </div>
                    <p className={`mt-1.5 text-[12px] ${high ? 'font-semibold text-danger' : 'text-ink-3'}`}>
                        {percent} % du quota utilisé.{' '}
                        {high ? 'Au-delà du quota, les dépôts et les nouvelles versions sont refusés.' : `Les Responsables GED sont prévenus à ${alert} %.`}
                    </p>
                </div>
            )}
        </SettingsCard>
    );
}

/** Paramètres de dépôt (S3) : taille maximale et dépôt multiple ; formats en lecture seule. */
export function DepositCard({ data }: { data: SettingsOverview }) {
    const editable = data.can.documentary;
    const save = useSaveSettings();
    const [maxMb, setMaxMb] = useState(data.settings['deposit.max_mb']);
    const [multiple, setMultiple] = useState(data.settings['deposit.multiple']);
    useEffect(() => {
        setMaxMb(data.settings['deposit.max_mb']);
        setMultiple(data.settings['deposit.multiple']);
    }, [data.settings]);
    const dirty = maxMb !== data.settings['deposit.max_mb'] || multiple !== data.settings['deposit.multiple'];

    return (
        <SettingsCard icon={Upload} title="Paramètres de dépôt" readOnly={!editable}>
            {save.isError && <FormAlert tone="error">{apiErrorMessage(save.error)}</FormAlert>}
            <SettingRow title="Taille maximale par fichier" hint={`Plafond fixé à ${data.deposit.max_cap_mb} Mo (Q-04)`}>
                <Select aria-label="Taille maximale par fichier" className="w-28" value={String(maxMb)} disabled={!editable} onChange={(e) => setMaxMb(Number(e.target.value))}>
                    {MAX_MB_CHOICES.map((mb) => (
                        <option key={mb} value={mb}>
                            {mb} Mo
                        </option>
                    ))}
                </Select>
            </SettingRow>
            <SettingRow title="Dépôt multiple" hint={`Plusieurs fichiers par dépôt (${data.deposit.max_files} au plus)`}>
                <Switch label="Dépôt multiple" checked={multiple} disabled={!editable} onChange={setMultiple} />
            </SettingRow>
            <SettingRow title="Formats autorisés" hint="Contrôle du contenu réel du fichier, pas seulement de l'extension">
                <LockedNote>Liste fixée (Q-04)</LockedNote>
            </SettingRow>
            <div className="mb-2 flex flex-wrap gap-1.5">
                {data.deposit.allowed.map((ext) => (
                    <span key={ext} className={`${chip} bg-ok-bg text-ok`}>
                        {ext}
                    </span>
                ))}
            </div>
            <p className="mb-1 text-[12px] font-semibold text-ink-2">Formats refusés</p>
            <div className="mb-2 flex flex-wrap gap-1.5">
                {data.deposit.refused.map((ext) => (
                    <span key={ext} className={`${chip} bg-danger-bg text-danger`}>
                        {ext}
                    </span>
                ))}
            </div>
            <SettingRow title="Analyse antivirus" hint={data.deposit.antivirus}>
                <LockedNote />
            </SettingRow>
            {editable && (
                <div className="mt-3 flex justify-end">
                    <Button onClick={() => save.mutate({ 'deposit.max_mb': maxMb, 'deposit.multiple': multiple })} disabled={!dirty} loading={save.isPending}>
                        Enregistrer
                    </Button>
                </div>
            )}
        </SettingsCard>
    );
}

/** Paramètres d'archivage (S4) : délai avant proposition ; règles RG-11 et RG-12 verrouillées. */
export function ArchiveCard({ data }: { data: SettingsOverview }) {
    const editable = data.can.documentary;
    const save = useSaveSettings();
    const [delay, setDelay] = useState(data.settings['archive.delay_years']);
    useEffect(() => setDelay(data.settings['archive.delay_years']), [data.settings]);

    return (
        <SettingsCard icon={Archive} title="Paramètres d'archivage" readOnly={!editable}>
            {save.isError && <FormAlert tone="error">{apiErrorMessage(save.error)}</FormAlert>}
            <SettingRow title="Délai avant proposition d'archivage" hint="Compté depuis la fin de l'exercice ; à vérifier au regard des obligations légales">
                <Select aria-label="Délai avant proposition d'archivage" className="w-40" value={String(delay)} disabled={!editable} onChange={(e) => setDelay(Number(e.target.value))}>
                    {ARCHIVE_DELAY_CHOICES.map((y) => (
                        <option key={y} value={y}>
                            {y === 0 ? 'Dès la clôture' : `${y} an${y > 1 ? 's' : ''}`}
                        </option>
                    ))}
                </Select>
            </SettingRow>
            <SettingRow title="Confirmation manuelle par un autre compte" hint="L'archivage n'est jamais automatique (RG-11, A1)">
                <LockedNote />
            </SettingRow>
            <SettingRow title="Motif obligatoire pour la réouverture" hint="Réouverture exceptionnelle journalisée (RG-12)">
                <LockedNote />
            </SettingRow>
            <p className="mt-2 text-[11.5px] text-ink-3">Les règles de conservation, d'hébergement et de destruction restent à valider par le cabinet (X6).</p>
            {editable && (
                <div className="mt-3 flex justify-end">
                    <Button onClick={() => save.mutate({ 'archive.delay_years': delay })} disabled={delay === data.settings['archive.delay_years']} loading={save.isPending}>
                        Enregistrer
                    </Button>
                </div>
            )}
        </SettingsCard>
    );
}

const NOTIFICATIONS: [keyof SettingsValues, string, string][] = [
    ['notify.deposit', 'Dépôt de document', 'Notifier les valideurs du périmètre'],
    ['notify.validation', 'Validation', 'Notifier le déposant'],
    ['notify.rejection', 'Rejet', 'Notifier le déposant avec le motif'],
    ['notify.archive', 'Archivage', 'Notifier la direction et le Responsable GED'],
    ['notify.digest', 'Synthèse hebdomadaire', 'Résumé chaque lundi matin'],
];

/** Paramètres de notification (S4) : enregistrés maintenant, appliqués par le module Notifications. */
export function NotificationsCard({ data }: { data: SettingsOverview }) {
    const editable = data.can.manage;
    const save = useSaveSettings();

    return (
        <SettingsCard icon={Bell} title="Paramètres de notification" readOnly={!editable}>
            {save.isError && <FormAlert tone="error">{apiErrorMessage(save.error)}</FormAlert>}
            {NOTIFICATIONS.map(([key, title, hint]) => (
                <SettingRow key={key} title={title} hint={hint}>
                    <Switch label={title} checked={Boolean(data.settings[key])} disabled={!editable || save.isPending} onChange={(checked) => save.mutate({ [key]: checked })} />
                </SettingRow>
            ))}
            <p className="mt-2 text-[11.5px] text-ink-3">
                Canal : notifications internes à l'application, appliquées avec le module Notifications. Les canaux e-mail et SMS restent à confirmer par le cabinet.
            </p>
        </SettingsCard>
    );
}

/** Règle de nommage (X4) et testeur. */
export function NamingCard({ data }: { data: SettingsOverview }) {
    const [input, setInput] = useState<NamingInput>({
        document_date: new Date().toISOString().slice(0, 10),
        client_code: 'CLI-0001',
        type_code: data.types.find((t) => t.is_active)?.code ?? '',
        tiers: 'Orange CI',
        label: 'Abonnement fibre mars',
        extension: 'pdf',
    });
    const [result, setResult] = useState<string | null>(null);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        if (!input.type_code || input.label.trim().length === 0) return;
        const timer = setTimeout(() => {
            computeName(input).then(
                (name) => {
                    setResult(name);
                    setError(null);
                },
                (e) => setError(apiErrorMessage(e)),
            );
        }, 300);

        return () => clearTimeout(timer);
    }, [input]);

    const set = (patch: Partial<NamingInput>) => setInput((c) => ({ ...c, ...patch }));

    return (
        <SettingsCard icon={KeyRound} title="Règles de nommage">
            <p className="rounded-lg bg-ebene px-3 py-2 font-mono text-[12px] text-or-clair">{data.naming.pattern}</p>
            <p className="my-2.5 text-[12px] text-ink-2">{data.naming.rules}</p>
            <div className="grid gap-2.5 sm:grid-cols-2">
                <label className="text-xs font-semibold text-ink-2">
                    Date du document
                    <input type="date" className={`${inputClass} mt-1`} value={input.document_date} onChange={(e) => set({ document_date: e.target.value })} />
                </label>
                <label className="text-xs font-semibold text-ink-2">
                    Propriétaire (code client, vide pour CAB)
                    <input className={`${inputClass} mt-1`} value={input.client_code} maxLength={20} onChange={(e) => set({ client_code: e.target.value })} />
                </label>
                <label className="text-xs font-semibold text-ink-2">
                    Type
                    <Select aria-label="Type" className="mt-1" value={input.type_code} onChange={(e) => set({ type_code: e.target.value })}>
                        {data.types.map((t) => (
                            <option key={t.id} value={t.code}>
                                {t.code} · {t.name}
                            </option>
                        ))}
                    </Select>
                </label>
                <label className="text-xs font-semibold text-ink-2">
                    Tiers
                    <input className={`${inputClass} mt-1`} value={input.tiers} maxLength={120} onChange={(e) => set({ tiers: e.target.value })} />
                </label>
                <label className="text-xs font-semibold text-ink-2">
                    Libellé
                    <input className={`${inputClass} mt-1`} value={input.label} maxLength={160} onChange={(e) => set({ label: e.target.value })} />
                </label>
                <label className="text-xs font-semibold text-ink-2">
                    Extension
                    <input className={`${inputClass} mt-1`} value={input.extension} maxLength={10} onChange={(e) => set({ extension: e.target.value })} />
                </label>
            </div>
            {error && <div className="mt-2.5"><FormAlert tone="error">{error}</FormAlert></div>}
            <p className="mt-2.5 rounded-lg border border-contour/60 bg-sable px-3 py-2 font-mono text-[12px] break-all text-ebene" aria-live="polite">
                <span className="font-sans text-[11.5px] font-semibold text-ink-3">Résultat : </span>
                {input.label.trim() ? (result ?? '') : 'Saisissez un libellé'}
            </p>
        </SettingsCard>
    );
}

/** Catégories documentaires (S2) : consultation avec le nombre de types, renommage. */
export function CategoriesCard({ data }: { data: SettingsOverview }) {
    const client = useQueryClient();
    const toast = useToast();
    const [editing, setEditing] = useState<number | null>(null);
    const [name, setName] = useState('');
    const rename = useMutation({
        mutationFn: ({ id, value }: { id: number; value: string }) => renameCategory(id, value),
        onSuccess: () => {
            setEditing(null);
            void client.invalidateQueries({ queryKey: ['settings'] });
            toast({ tone: 'success', title: 'Catégorie renommée' });
        },
    });

    return (
        <SettingsCard icon={ClipboardList} title="Catégories documentaires" readOnly={!data.can.documentary}>
            {rename.isError && <FormAlert tone="error">{apiErrorMessage(rename.error)}</FormAlert>}
            <ul className="flex flex-col">
                {data.categories.map((c) => (
                    <li key={c.id} className="flex items-center gap-2 border-b border-line-soft py-2 last:border-b-0">
                        {editing === c.id ? (
                            <form
                                className="flex flex-1 gap-2"
                                onSubmit={(e) => {
                                    e.preventDefault();
                                    rename.mutate({ id: c.id, value: name });
                                }}
                            >
                                <input aria-label={`Nouveau nom de ${c.name}`} className={inputClass} value={name} maxLength={120} autoFocus onChange={(e) => setName(e.target.value)} />
                                <Button type="submit" size="sm" loading={rename.isPending} disabled={name.trim().length < 3}>
                                    Enregistrer
                                </Button>
                                <Button type="button" size="sm" variant="secondary" onClick={() => setEditing(null)}>
                                    Annuler
                                </Button>
                            </form>
                        ) : (
                            <>
                                <span className="min-w-0 flex-1">
                                    <b className="block text-[13px] font-semibold text-ink">{c.name}</b>
                                    <span className="block text-[11.5px] text-ink-3">
                                        {c.code} · {c.types} type{c.types > 1 ? 's' : ''}
                                    </span>
                                </span>
                                {data.can.documentary && (
                                    <button
                                        type="button"
                                        aria-label={`Renommer ${c.name}`}
                                        onClick={() => {
                                            setEditing(c.id);
                                            setName(c.name);
                                        }}
                                        className="inline-flex size-[30px] items-center justify-center rounded-[7px] text-ink-3 hover:bg-sable hover:text-or-brun"
                                    >
                                        <Pencil aria-hidden="true" className="size-3.5" />
                                    </button>
                                )}
                            </>
                        )}
                    </li>
                ))}
            </ul>
            <p className="mt-2 text-[11.5px] text-ink-3">Les catégories suivent les rubriques de l'arborescence (X1) : elles se renomment mais ne s'ajoutent ni ne se retirent.</p>
        </SettingsCard>
    );
}

/** Départements (maquette) : résumé, gestion dans le module Départements. */
export function DepartmentsCard({ data }: { data: SettingsOverview }) {
    return (
        <SettingsCard icon={Briefcase} title="Départements">
            <ul className="flex flex-col">
                {data.departments.map((d) => (
                    <li key={d.id} className="border-b border-line-soft py-2 last:border-b-0">
                        <b className="block text-[13px] font-semibold text-ink">{d.name}</b>
                        <span className="block text-[11.5px] text-ink-3">
                            {d.code} · responsable : {d.manager ?? 'non désigné'} · {d.clients} client{d.clients > 1 ? 's' : ''}
                        </span>
                    </li>
                ))}
                {data.departments.length === 0 && <li className="py-2 text-[12.5px] text-ink-3">Aucun département actif.</li>}
            </ul>
            <p className="mt-2 text-[11.5px] text-ink-3">La gestion complète des départements et de leurs collaborateurs s'effectue dans le module Départements.</p>
            <Link to="/departements" className="mt-2.5 inline-flex h-[30px] items-center gap-[7px] rounded-lg border border-line bg-white px-2.5 text-xs font-semibold text-ink hover:bg-sable">
                <ArrowRight aria-hidden="true" className="size-3.5" /> Ouvrir le module Départements
            </Link>
        </SettingsCard>
    );
}
