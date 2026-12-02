import { zodResolver } from '@hookform/resolvers/zod';
import { useQueryClient } from '@tanstack/react-query';
import { BadgeCheck, Building, FileText, HardDrive, Hash, Landmark, Mail, MapPin, Phone, Save, Scale, UserRound } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';

import type { OrganizationType } from '@/api/auth';
import {
    ORGANIZATION_TYPES,
    removeCompanyLogo,
    removeCompanyStamp,
    uploadCompanyLogo,
    uploadCompanyStamp,
    type Company,
    type CompanyPayload,
} from '@/api/companies';
import { FormAlert } from '@/components/form/FormAlert';
import { IconInput } from '@/components/form/IconInput';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { LogoUploader } from '@/features/admin/companies/LogoUploader';
import { useCreateCompany, useUpdateCompany } from '@/features/admin/companies/useCompaniesModule';
import { codeHint } from '@/lib/codes';
import { applyServerErrors } from '@/lib/serverErrors';

const schema = z.object({
    code: z.string().trim(),
    type: z.string(),
    name: z.string().trim().min(2, 'Saisissez le nom de la compagnie (2 caractères minimum).').max(160, 'Nom trop long (160 caractères maximum).'),
    short_name: z.string().trim().max(30, 'Sigle trop long (30 caractères maximum).'),
    legal_form: z.string().trim().max(60, 'Forme juridique trop longue (60 caractères maximum).'),
    signatory_name: z.string().trim().max(120, 'Nom du signataire trop long (120 caractères maximum).'),
    signatory_title: z.string().trim().max(120, 'Fonction du signataire trop longue (120 caractères maximum).'),
    rccm: z.string().trim().max(60, 'RCCM trop long (60 caractères maximum).'),
    dfe: z.string().trim().max(60, 'Numéro DFÉ trop long (60 caractères maximum).'),
    address: z.string().trim().max(255, 'Adresse trop longue (255 caractères maximum).'),
    phone: z.string().trim().max(40, 'Téléphone trop long (40 caractères maximum).'),
    email: z.union([z.literal(''), z.string().trim().pipe(z.email('Cette adresse e-mail n’est pas valide.'))]),
    // Quota de stockage en Go (décision B4) : vide pour illimité.
    storage_quota_gb: z.string().trim().regex(/^(|[1-9][0-9]{0,4})$/, 'Saisissez un nombre entier de Go (1 à 99 999), ou laissez vide pour illimité.'),
});

type FormValues = z.infer<typeof schema>;

const FIELDS = ['type', 'name', 'short_name', 'legal_form', 'rccm', 'dfe', 'address', 'phone', 'email', 'signatory_name', 'signatory_title', 'storage_quota_gb'] as const;

type CompanyFormDialogProps = {
    /** undefined : fenêtre fermée ; null : création ; compagnie : modification. */
    company: Company | null | undefined;
    onClose: () => void;
    onSaved: (company: Company, created: boolean) => void;
};

function blankToNull(value: string): string | null {
    return value.trim() === '' ? null : value.trim();
}

/** Création ou modification d'une compagnie (étape A). Le code est généré à partir du nom (02/12/2026), puis figé. */
export function CompanyFormDialog({ company, onClose, onSaved }: CompanyFormDialogProps) {
    const open = company !== undefined;
    const editing = company ?? null;
    const createMutation = useCreateCompany();
    const updateMutation = useUpdateCompany();
    const [serverError, setServerError] = useState<string | null>(null);
    const [logoUrl, setLogoUrl] = useState<string | null>(null);
    const [stampUrl, setStampUrl] = useState<string | null>(null);
    const queryClient = useQueryClient();

    const {
        register,
        handleSubmit,
        reset,
        setError,
        watch,
        formState: { errors },
    } = useForm<FormValues>({ resolver: zodResolver(schema) });

    useEffect(() => {
        if (!open) return;
        setServerError(null);
        setLogoUrl(editing?.logo_url ?? null);
        setStampUrl(editing?.stamp_url ?? null);
        reset({
            code: editing?.code ?? '',
            type: editing?.type ?? '',
            name: editing?.name ?? '',
            short_name: editing?.short_name ?? '',
            legal_form: editing?.legal_form ?? '',
            signatory_name: editing?.signatory_name ?? '',
            signatory_title: editing?.signatory_title ?? '',
            rccm: editing?.rccm ?? '',
            dfe: editing?.dfe ?? '',
            address: editing?.address ?? '',
            phone: editing?.phone ?? '',
            email: editing?.email ?? '',
            storage_quota_gb: editing?.storage_quota_gb ? String(editing.storage_quota_gb) : '',
        });
    }, [open, editing, reset]);

    const pending = createMutation.isPending || updateMutation.isPending;
    const selectedType = watch('type');

    const onSubmit = handleSubmit((values) => {
        setServerError(null);

        if (!editing && !ORGANIZATION_TYPES.some((t) => t.value === values.type)) {
            setError('type', { type: 'manual', message: 'Choisissez le type d’organisation : Cabinet ou Entreprise.' });
            return;
        }

        const payload: CompanyPayload = {
            name: values.name,
            short_name: blankToNull(values.short_name),
            legal_form: blankToNull(values.legal_form),
            signatory_name: blankToNull(values.signatory_name),
            signatory_title: blankToNull(values.signatory_title),
            rccm: blankToNull(values.rccm),
            dfe: blankToNull(values.dfe),
            address: blankToNull(values.address),
            phone: blankToNull(values.phone),
            email: blankToNull(values.email),
            storage_quota_gb: values.storage_quota_gb === '' ? null : Number(values.storage_quota_gb),
        };
        const onError = (error: unknown) => setServerError(applyServerErrors(error, setError, FIELDS));

        if (editing) {
            updateMutation.mutate({ id: editing.id, payload }, { onSuccess: (saved) => onSaved(saved, false), onError });
        } else {
            createMutation.mutate({ ...payload, type: values.type as OrganizationType }, { onSuccess: (saved) => onSaved(saved, true), onError });
        }
    });

    return (
        <Modal
            open={open}
            onClose={onClose}
            icon={Building}
            tone="gold"
            size="lg"
            title={editing ? 'Modifier la compagnie' : 'Nouvelle compagnie'}
            subtitle={editing ? `${editing.code} · ${editing.name}` : 'Son arborescence et ses référentiels seront créés automatiquement'}
            note="Action journalisée."
            footer={
                <>
                    <Button variant="secondary" onClick={onClose} disabled={pending}>
                        Annuler
                    </Button>
                    <Button type="submit" form="company-form" loading={pending} icon={<Save aria-hidden="true" className="size-4" />}>
                        {editing ? 'Enregistrer' : 'Créer la compagnie'}
                    </Button>
                </>
            }
        >
            <form id="company-form" onSubmit={onSubmit} noValidate>
                {serverError && <FormAlert tone="error">{serverError}</FormAlert>}

                <FormAlert tone="info">
                    {editing
                        ? 'Le code et le type de l’organisation sont définitifs et ne peuvent pas être modifiés.'
                        : selectedType === 'entreprise'
                          ? 'L’entreprise reçoit son Espace Entreprise, ses services par défaut (Direction générale, Finances, RH, Commercial, Juridique, Achats) et ses types documentaires. Créez ensuite son administrateur.'
                          : 'L’organisation reçoit l’arborescence et les types documentaires de son type. Créez ensuite son administrateur.'}
                </FormAlert>

                <fieldset className="mb-3.5" aria-describedby={errors.type ? 'company-type-error' : undefined}>
                    <legend className="mb-[5px] text-xs font-semibold text-ink-2">Type d’organisation *</legend>
                    <div className="grid gap-2.5 sm:grid-cols-2">
                        {ORGANIZATION_TYPES.map((option) => {
                            const checked = selectedType === option.value;

                            return (
                                <label
                                    key={option.value}
                                    className={`flex items-start gap-2.5 rounded-[10px] border px-3 py-2.5 text-[13px] ${checked ? 'border-or bg-sable' : 'border-line-soft bg-white'} ${editing ? 'cursor-not-allowed opacity-70' : 'cursor-pointer hover:border-contour'}`}
                                >
                                    <input type="radio" value={option.value} className="mt-0.5 size-4 accent-or" disabled={editing !== null} {...register('type')} />
                                    <span>
                                        <span className="block font-semibold text-ink">{option.label}</span>
                                        <span className="block text-[12px] leading-snug text-ink-3">{option.description}</span>
                                    </span>
                                </label>
                            );
                        })}
                    </div>
                    {errors.type?.message && (
                        <p id="company-type-error" role="alert" className="mt-1 text-xs text-danger">
                            {errors.type.message}
                        </p>
                    )}
                </fieldset>

                {editing ? (
                    <div className="grid gap-x-3 sm:grid-cols-[180px_1fr]">
                        <IconInput label="Code" icon={Hash} value={editing.code} disabled readOnly />
                        <IconInput label="Nom de la compagnie *" icon={Building} placeholder="Ex. ACME Industries" data-autofocus error={errors.name?.message} {...register('name')} />
                    </div>
                ) : (
                    <>
                        <IconInput label="Nom de la compagnie *" icon={Building} placeholder="Ex. ABS Corporation" data-autofocus error={errors.name?.message} {...register('name')} />
                        <p className="-mt-2 mb-3.5 text-[11.5px] text-ink-3">Code : {codeHint(watch('name') ?? '')}</p>
                    </>
                )}

                <div className="grid gap-x-3 sm:grid-cols-2">
                    <IconInput label="Sigle" icon={BadgeCheck} placeholder="Ex. ACME" error={errors.short_name?.message} {...register('short_name')} />
                    <IconInput label="Forme juridique" icon={Scale} placeholder="Ex. SARL, SA, SAS" error={errors.legal_form?.message} {...register('legal_form')} />
                </div>

                <div className="grid gap-x-3 sm:grid-cols-2">
                    <IconInput label="RCCM" icon={FileText} placeholder="CI-ABJ-2026-B-00000" error={errors.rccm?.message} {...register('rccm')} />
                    <IconInput label="Numéro DFÉ" icon={Landmark} placeholder="0000000 X 0" error={errors.dfe?.message} {...register('dfe')} />
                </div>

                <IconInput label="Adresse" icon={MapPin} placeholder="Commune, quartier, ville" error={errors.address?.message} {...register('address')} />

                <div className="grid gap-x-3 sm:grid-cols-2">
                    <IconInput label="Téléphone" icon={Phone} error={errors.phone?.message} {...register('phone')} />
                    <IconInput label="E-mail" icon={Mail} type="email" error={errors.email?.message} {...register('email')} />
                </div>

                <div className="grid gap-x-3 sm:grid-cols-2">
                    <IconInput label="Signataire" icon={UserRound} placeholder="Nom et prénom" error={errors.signatory_name?.message} {...register('signatory_name')} />
                    <IconInput label="Fonction du signataire" icon={BadgeCheck} placeholder="Ex. Directeur général" error={errors.signatory_title?.message} {...register('signatory_title')} />
                </div>

                <div className="grid gap-x-3 sm:grid-cols-2">
                    <IconInput
                        label="Quota de stockage (Go)"
                        icon={HardDrive}
                        inputMode="numeric"
                        placeholder="Vide : illimité"
                        error={errors.storage_quota_gb?.message}
                        {...register('storage_quota_gb')}
                    />
                    <p className="mt-[22px] text-[12px] leading-snug text-ink-3">
                        Taille réelle des fichiers, toutes versions et corbeille comprises. Au-delà, les dépôts sont refusés ; les Responsables GED sont prévenus à 80 %.
                    </p>
                </div>
            </form>

            {editing && (
                <section aria-label="Logo de la compagnie" className="mt-1 border-t border-line-soft pt-3.5">
                    <h3 className="mb-2.5 text-[11px] font-extrabold tracking-[1px] text-ebene uppercase">Logo de la compagnie</h3>
                    <LogoUploader
                        currentUrl={logoUrl}
                        onUpload={async (file) => setLogoUrl(await uploadCompanyLogo(editing.id, file))}
                        onRemove={async () => {
                            await removeCompanyLogo(editing.id);
                            setLogoUrl(null);
                        }}
                        onChanged={() => void queryClient.invalidateQueries({ queryKey: ['companies'] })}
                    />
                </section>
            )}

            {editing && (
                <section aria-label="Cachet de la compagnie" className="mt-3.5 border-t border-line-soft pt-3.5">
                    <h3 className="mb-1 text-[11px] font-extrabold tracking-[1px] text-ebene uppercase">Cachet de la compagnie</h3>
                    <p className="mb-2.5 text-[12px] text-ink-3">Visible uniquement par le Super Administrateur et l’Administrateur de l’organisation.</p>
                    <LogoUploader
                        noun="cachet"
                        currentUrl={stampUrl}
                        onUpload={async (file) => setStampUrl(await uploadCompanyStamp(editing.id, file))}
                        onRemove={async () => {
                            await removeCompanyStamp(editing.id);
                            setStampUrl(null);
                        }}
                        onChanged={() => void queryClient.invalidateQueries({ queryKey: ['companies'] })}
                    />
                </section>
            )}
        </Modal>
    );
}
