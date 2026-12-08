import { zodResolver } from '@hookform/resolvers/zod';
import { Mail, Send, User as UserIcon, UserPlus } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';

import type { AdminUser, CredentialsOutcome } from '@/api/admin';
import type { Company } from '@/api/companies';
import { FormAlert } from '@/components/form/FormAlert';
import { IconInput } from '@/components/form/IconInput';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { useCreateCompanyAdministrator } from '@/features/admin/companies/useCompaniesModule';
import { applyServerErrors } from '@/lib/serverErrors';

const schema = z.object({
    name: z.string().trim().min(2, 'Saisissez le nom complet (2 caractères minimum).').max(255, 'Nom trop long.'),
    email: z.string().trim().min(1, 'Saisissez l’adresse e-mail.').pipe(z.email('Cette adresse e-mail n’est pas valide.')),
});

type FormValues = z.infer<typeof schema>;

const FIELDS = ['name', 'email'] as const;

type CompanyAdministratorDialogProps = {
    /** null : fenêtre fermée. */
    company: Company | null;
    onClose: () => void;
    /** Résultat de l'envoi des identifiants par e-mail (le mot de passe n'est jamais renvoyé). */
    onCreated: (user: AdminUser, outcome: CredentialsOutcome) => void;
};

/**
 * Création de l'administrateur d'une compagnie par le Super Administrateur (décision M1), ouverte
 * aussitôt l'organisation créée. Invitations (08/12/2026) : aucun mot de passe à saisir ; il est généré
 * par le serveur, envoyé par e-mail à l'administrateur et à changer à sa première connexion.
 */
export function CompanyAdministratorDialog({ company, onClose, onCreated }: CompanyAdministratorDialogProps) {
    const mutation = useCreateCompanyAdministrator();
    const [serverError, setServerError] = useState<string | null>(null);

    const {
        register,
        handleSubmit,
        reset,
        setError,
        formState: { errors },
    } = useForm<FormValues>({ resolver: zodResolver(schema) });

    useEffect(() => {
        if (!company) return;
        setServerError(null);
        reset({ name: '', email: '' });
    }, [company, reset]);

    const onSubmit = handleSubmit((values) => {
        if (!company) return;
        setServerError(null);
        mutation.mutate(
            {
                companyId: company.id,
                payload: { name: values.name, email: values.email },
            },
            {
                onSuccess: ({ user, ...sent }) => onCreated(user, sent),
                onError: (error) => setServerError(applyServerErrors(error, setError, FIELDS)),
            },
        );
    });

    return (
        <Modal
            open={company !== null}
            onClose={onClose}
            icon={UserPlus}
            tone="gold"
            title="Ajouter un administrateur"
            subtitle={company ? `${company.code} · ${company.name}` : undefined}
            note="Action journalisée, sans le mot de passe."
            footer={
                <>
                    <Button variant="secondary" onClick={onClose} disabled={mutation.isPending}>
                        Annuler
                    </Button>
                    <Button type="submit" form="company-admin-form" loading={mutation.isPending} icon={<UserPlus aria-hidden="true" className="size-4" />}>
                        Créer l’administrateur
                    </Button>
                </>
            }
        >
            <form id="company-admin-form" onSubmit={onSubmit} noValidate>
                {serverError && <FormAlert tone="error">{serverError}</FormAlert>}
                <FormAlert tone="info">
                    L’administrateur gère les comptes, les services ou départements, les référentiels et la fiche d’identité de son
                    organisation. En cas d’oubli, il réinitialise son mot de passe par « Mot de passe oublié ».
                </FormAlert>
                <div className="grid gap-x-3 sm:grid-cols-2">
                    <IconInput label="Nom complet *" icon={UserIcon} autoComplete="off" data-autofocus error={errors.name?.message} {...register('name')} />
                    <IconInput label="Adresse e-mail professionnelle *" icon={Mail} type="email" autoComplete="off" error={errors.email?.message} {...register('email')} />
                </div>

                <p className="mb-1 flex items-start gap-2 text-[12.5px] leading-relaxed text-ink-2">
                    <Send aria-hidden="true" className="mt-0.5 size-3.5 shrink-0 text-or-brun" />
                    <span>
                        Une invitation est envoyée à cette adresse avec un <strong className="font-semibold text-ink">mot de passe temporaire</strong>, généré
                        automatiquement et jamais affiché. L’administrateur le remplace par le sien à sa première connexion.
                    </span>
                </p>
            </form>
        </Modal>
    );
}
