import { ImageUp, Trash2, Upload } from 'lucide-react';
import { useEffect, useId, useRef, useState } from 'react';

import { apiErrorMessage } from '@/api/client';
import { notify } from '@/components/ui/Toast';
import { FormAlert } from '@/components/form/FormAlert';
import { Button } from '@/components/ui/Button';

const ACCEPTED = ['image/png', 'image/jpeg', 'image/webp'];
const MAX_BYTES = 2 * 1024 * 1024;

type LogoUploaderProps = {
    /** Logo actuel (adresse servie par l'API) ; null sans logo. */
    currentUrl: string | null;
    onUpload: (file: File) => Promise<unknown>;
    onRemove: () => Promise<unknown>;
    /** Appelé après un import ou un retrait réussi. */
    onChanged?: (message: string) => void;
    /** Image gérée : le logo, ou le cachet (fiche d'identité, 02/12/2026). */
    noun?: 'logo' | 'cachet';
};

/**
 * Import du logo d'une compagnie (étape C, décision M9) : aperçu avant validation, remplacement,
 * retrait confirmé sur place. PNG, JPG ou WebP, 2 Mo au plus ; le serveur refait tous les contrôles.
 */
export function LogoUploader({ currentUrl, onUpload, onRemove, onChanged, noun = 'logo' }: LogoUploaderProps) {
    const Noun = noun.charAt(0).toUpperCase() + noun.slice(1);
    const inputId = useId();
    const inputRef = useRef<HTMLInputElement>(null);
    const [file, setFile] = useState<File | null>(null);
    const [preview, setPreview] = useState<string | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [pending, setPending] = useState<'upload' | 'remove' | null>(null);
    const [confirmRemove, setConfirmRemove] = useState(false);

    useEffect(() => () => {
        if (preview) URL.revokeObjectURL(preview);
    }, [preview]);

    const choose = (selected: File | undefined) => {
        setError(null);
        setConfirmRemove(false);
        if (!selected) return;
        if (!ACCEPTED.includes(selected.type)) {
            setError(`Le ${noun} doit être une image PNG, JPG ou WebP.`);
            return;
        }
        if (selected.size > MAX_BYTES) {
            setError(`Le ${noun} ne doit pas dépasser 2 Mo.`);
            return;
        }
        if (preview) URL.revokeObjectURL(preview);
        setFile(selected);
        setPreview(URL.createObjectURL(selected));
    };

    const cancel = () => {
        if (preview) URL.revokeObjectURL(preview);
        setFile(null);
        setPreview(null);
        setError(null);
        if (inputRef.current) inputRef.current.value = '';
    };

    const save = async () => {
        if (!file) return;
        setPending('upload');
        setError(null);
        try {
            await onUpload(file);
            cancel();
            onChanged?.(`${Noun} enregistré.`);
        } catch (err) {
            setError(apiErrorMessage(err));
            notify({ tone: 'error', title: 'Enregistrement impossible', message: apiErrorMessage(err) });
        } finally {
            setPending(null);
        }
    };

    const remove = async () => {
        setPending('remove');
        setError(null);
        try {
            await onRemove();
            setConfirmRemove(false);
            onChanged?.(`${Noun} retiré.`);
        } catch (err) {
            setError(apiErrorMessage(err));
            notify({ tone: 'error', title: 'Retrait impossible', message: apiErrorMessage(err) });
        } finally {
            setPending(null);
        }
    };

    const shown = preview ?? currentUrl;

    return (
        <div>
            {error && <FormAlert tone="error">{error}</FormAlert>}
            <div className="flex flex-wrap items-center gap-4">
                <div className="flex size-24 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-dashed border-contour bg-linear-135 from-sable to-naturel p-2">
                    {shown ? (
                        <img src={shown} alt={preview ? `Aperçu du nouveau ${noun}` : `${Noun} actuel`} className="max-h-full max-w-full object-contain" />
                    ) : (
                        <ImageUp aria-hidden="true" className="size-8 text-or" />
                    )}
                </div>
                <div className="min-w-0 flex-1 text-[12.5px] text-ink-2">
                    <p className="font-semibold text-ebene">
                        {preview ? `Aperçu : le ${noun} n’est pas encore enregistré.` : currentUrl ? `${Noun} actuel` : `Aucun ${noun}`}
                    </p>
                    <p className="mt-0.5">PNG, JPG ou WebP, 2 Mo au plus, entre 64 et 4 000 pixels de côté.</p>
                    <input
                        ref={inputRef}
                        id={inputId}
                        type="file"
                        accept={ACCEPTED.join(',')}
                        className="sr-only"
                        onChange={(event) => choose(event.target.files?.[0])}
                    />
                    <div className="mt-2.5 flex flex-wrap gap-2">
                        {preview ? (
                            <>
                                <Button size="sm" onClick={() => void save()} loading={pending === 'upload'} icon={<Upload aria-hidden="true" className="size-3.5" />}>
                                    {`Enregistrer le ${noun}`}
                                </Button>
                                <Button size="sm" variant="secondary" onClick={cancel} disabled={pending !== null}>
                                    Annuler
                                </Button>
                            </>
                        ) : confirmRemove ? (
                            <>
                                <Button size="sm" variant="danger" onClick={() => void remove()} loading={pending === 'remove'}>
                                    Confirmer le retrait
                                </Button>
                                <Button size="sm" variant="secondary" onClick={() => setConfirmRemove(false)} disabled={pending !== null}>
                                    Annuler
                                </Button>
                            </>
                        ) : (
                            <>
                                <label
                                    htmlFor={inputId}
                                    className="inline-flex h-[30px] cursor-pointer items-center gap-[7px] rounded-lg border border-line bg-white px-2.5 text-xs font-semibold text-ink hover:border-contour hover:bg-sable hover:text-or-brun"
                                >
                                    <ImageUp aria-hidden="true" className="size-3.5" />
                                    {currentUrl ? `Remplacer le ${noun}` : `Importer un ${noun}`}
                                </label>
                                {currentUrl && (
                                    <Button size="sm" variant="ghost" onClick={() => setConfirmRemove(true)} icon={<Trash2 aria-hidden="true" className="size-3.5" />}>
                                        {`Retirer le ${noun}`}
                                    </Button>
                                )}
                            </>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
}
