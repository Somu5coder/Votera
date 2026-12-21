import { AnimatePresence, motion } from 'framer-motion';
import {
  Check,
  FileText,
  Loader2,
  ShieldCheck,
  Upload,
  X,
} from 'lucide-react';
import { useRef, useState, type ChangeEvent, type DragEvent } from 'react';
import type {
  CitizenshipDocType,
  CitizenshipSubmissionPayload,
} from '../types.ts';

interface CitizenshipProofFormProps {
  defaultName?: string;
  onSubmit: (payload: CitizenshipSubmissionPayload) => Promise<void>;
  onSkip?: () => void;
}

const DOC_TYPES: Array<{ id: CitizenshipDocType; label: string }> = [
  { id: 'national_id', label: 'National ID' },
  { id: 'passport', label: 'Passport' },
  { id: 'voter_id', label: 'Voter ID' },
  { id: 'drivers_license', label: "Driver's License" },
];

const COUNTRIES = [
  'India',
  'United States',
  'United Kingdom',
  'Canada',
  'Australia',
  'Singapore',
  'Germany',
  'France',
  'Japan',
  'Brazil',
  'Other',
];

const ALLOWED_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'application/pdf',
];

const MAX_BYTES = 1.5 * 1024 * 1024;

export function CitizenshipProofForm({
  defaultName = '',
  onSubmit,
  onSkip,
}: CitizenshipProofFormProps) {
  const [legalName, setLegalName] = useState(defaultName);
  const [country, setCountry] = useState('India');
  const [documentType, setDocumentType] =
    useState<CitizenshipDocType>('national_id');
  const [documentNumber, setDocumentNumber] = useState('');
  const [proofFileName, setProofFileName] = useState('');
  const [proofFileType, setProofFileType] = useState('');
  const [proofDataUrl, setProofDataUrl] = useState('');
  const [attested, setAttested] = useState(false);

  const [dragging, setDragging] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const handleFile = (file: File | undefined) => {
    setError(null);
    if (!file) return;
    if (!ALLOWED_TYPES.includes(file.type)) {
      setError('Please upload a JPG, PNG, WebP image, or PDF document.');
      return;
    }
    if (file.size > MAX_BYTES) {
      setError('File size must be under 1.5 MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setProofFileName(file.name);
        setProofFileType(file.type);
        setProofDataUrl(reader.result);
      }
    };
    reader.onerror = () => {
      setError('Could not read the selected file. Please try again.');
    };
    reader.readAsDataURL(file);
  };

  const onInputChange = (e: ChangeEvent<HTMLInputElement>) => {
    handleFile(e.target.files?.[0]);
  };

  const onDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragging(false);
    handleFile(e.dataTransfer.files?.[0]);
  };

  const clearFile = () => {
    setProofFileName('');
    setProofFileType('');
    setProofDataUrl('');
    if (inputRef.current) inputRef.current.value = '';
  };

  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (legalName.trim().length < 2) {
      setError('Enter your full legal name as shown on your document.');
      return;
    }
    if (documentNumber.trim().replace(/[^A-Za-z0-9]/g, '').length < 5) {
      setError('Enter a valid document ID number (at least 5 characters).');
      return;
    }
    if (!proofDataUrl || !proofFileName) {
      setError('Upload a photo or PDF of your citizenship proof document.');
      return;
    }
    if (!attested) {
      setError('Confirm the declaration checkbox to complete verification.');
      return;
    }

    setSubmitting(true);
    try {
      await onSubmit({
        legalName: legalName.trim(),
        country,
        documentType,
        documentNumber: documentNumber.trim(),
        proofFileName,
        proofFileType,
        proofDataUrl,
        attested,
      });
    } catch (err: unknown) {
      setError(
        err instanceof Error
          ? err.message
          : 'Could not verify your citizenship proof.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  const inputClass =
    'w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#1D4ED8] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/20 dark:border-slate-700 dark:bg-slate-800 dark:text-white dark:placeholder:text-slate-500';

  return (
    <form onSubmit={handleFormSubmit} className="space-y-4">
      <div className="grid gap-3.5 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <label
            htmlFor="citizen-legal-name"
            className="block text-xs font-medium text-slate-700 dark:text-slate-300"
          >
            Full legal name
          </label>
          <input
            id="citizen-legal-name"
            type="text"
            value={legalName}
            onChange={(e) => setLegalName(e.target.value)}
            placeholder="Name as shown on your ID"
            className={`mt-1 ${inputClass}`}
          />
        </div>

        <div>
          <label
            htmlFor="citizen-country"
            className="block text-xs font-medium text-slate-700 dark:text-slate-300"
          >
            Country of citizenship
          </label>
          <select
            id="citizen-country"
            value={country}
            onChange={(e) => setCountry(e.target.value)}
            className={`mt-1 ${inputClass}`}
          >
            {COUNTRIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label
            htmlFor="citizen-doc-number"
            className="block text-xs font-medium text-slate-700 dark:text-slate-300"
          >
            Document ID number
          </label>
          <input
            id="citizen-doc-number"
            type="text"
            value={documentNumber}
            onChange={(e) => setDocumentNumber(e.target.value)}
            placeholder="e.g., AB1234567"
            className={`mt-1 font-mono ${inputClass}`}
          />
          <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
            Stored as a secure hash; only the last 4 digits are displayed.
          </p>
        </div>
      </div>

      {/* Document Type Selector */}
      <div>
        <span className="block text-xs font-medium text-slate-700 dark:text-slate-300">
          Document type
        </span>
        <div className="mt-1.5 grid grid-cols-2 gap-2">
          {DOC_TYPES.map((type) => {
            const active = documentType === type.id;
            return (
              <button
                key={type.id}
                type="button"
                onClick={() => setDocumentType(type.id)}
                className={`relative rounded-lg border px-3 py-2 text-xs font-medium transition-colors ${
                  active
                    ? 'border-[#1D4ED8] bg-[#1D4ED8]/8 text-[#1D4ED8] dark:border-blue-400 dark:bg-blue-500/15 dark:text-blue-300'
                    : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:text-slate-900 dark:border-slate-700 dark:bg-slate-800/60 dark:text-slate-300 dark:hover:border-slate-600'
                }`}
              >
                {type.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Drag & Drop File Upload */}
      <div>
        <span className="block text-xs font-medium text-slate-700 dark:text-slate-300">
          Upload proof document
        </span>
        <input
          ref={inputRef}
          type="file"
          accept=".jpg,.jpeg,.png,.webp,.pdf"
          onChange={onInputChange}
          className="sr-only"
        />

        <AnimatePresence mode="wait">
          {proofFileName ? (
            <motion.div
              key="file-attached"
              initial={{ opacity: 0, scale: 0.97 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.97 }}
              className="mt-1.5 flex items-center justify-between gap-3 rounded-xl border border-emerald-300 bg-emerald-50/70 p-3 dark:border-emerald-800 dark:bg-emerald-950/40"
            >
              <div className="flex min-w-0 items-center gap-3">
                {proofFileType.startsWith('image/') && proofDataUrl ? (
                  <img
                    src={proofDataUrl}
                    alt="Uploaded citizenship proof preview"
                    className="h-10 w-10 shrink-0 rounded-md object-cover ring-1 ring-emerald-200 dark:ring-emerald-800"
                  />
                ) : (
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-emerald-100 text-emerald-700 dark:bg-emerald-900/60 dark:text-emerald-300">
                    <FileText className="h-5 w-5" />
                  </div>
                )}
                <div className="min-w-0">
                  <p className="truncate text-xs font-semibold text-slate-900 dark:text-white">
                    {proofFileName}
                  </p>
                  <p className="text-[11px] text-emerald-700 dark:text-emerald-400">
                    Ready to submit
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={clearFile}
                aria-label="Remove uploaded file"
                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-slate-500 hover:bg-white hover:text-slate-900 dark:hover:bg-slate-800 dark:hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </motion.div>
          ) : (
            <motion.div
              key="file-dropzone"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => inputRef.current?.click()}
              onDragOver={(e) => {
                e.preventDefault();
                setDragging(true);
              }}
              onDragLeave={() => setDragging(false)}
              onDrop={onDrop}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  inputRef.current?.click();
                }
              }}
              className={`mt-1.5 flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed px-4 py-5 text-center transition-colors ${
                dragging
                  ? 'border-[#1D4ED8] bg-[#1D4ED8]/5 dark:border-blue-400 dark:bg-blue-500/10'
                  : 'border-slate-300 bg-slate-50/70 hover:border-slate-400 dark:border-slate-700 dark:bg-slate-800/40 dark:hover:border-slate-600'
              }`}
            >
              <Upload className="h-5 w-5 text-slate-400 dark:text-slate-500" />
              <p className="mt-1.5 text-xs font-medium text-slate-700 dark:text-slate-200">
                Click or drag your ID photo or PDF here
              </p>
              <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                JPG, PNG, WebP, or PDF · Max 1.5 MB
              </p>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Attestation checkbox */}
      <label className="flex cursor-pointer items-start gap-2.5 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
        <span className="relative mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center">
          <input
            type="checkbox"
            checked={attested}
            onChange={(e) => setAttested(e.target.checked)}
            className="peer sr-only"
          />
          <span className="h-4 w-4 rounded border border-slate-300 bg-white transition-colors peer-checked:border-[#1D4ED8] peer-checked:bg-[#1D4ED8] peer-focus-visible:ring-2 peer-focus-visible:ring-[#1D4ED8]/40 dark:border-slate-600 dark:bg-slate-800 dark:peer-checked:border-blue-500 dark:peer-checked:bg-blue-500" />
          {attested && (
            <Check className="pointer-events-none absolute h-3 w-3 stroke-[3] text-white" />
          )}
        </span>
        <span>
          I confirm this document is genuine and belongs to me for voter
          eligibility verification.
        </span>
      </label>

      {error && (
        <motion.p
          initial={{ opacity: 0, y: 4 }}
          animate={{ opacity: 1, y: 0 }}
          className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-800 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300"
        >
          {error}
        </motion.p>
      )}

      <div className="flex flex-wrap items-center gap-3 pt-1">
        <button
          type="submit"
          disabled={submitting}
          className="inline-flex flex-1 items-center justify-center gap-2 rounded-lg bg-[#1D4ED8] px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition-all hover:bg-[#1E40AF] active:scale-[0.98] disabled:opacity-60 dark:bg-blue-600 dark:hover:bg-blue-500"
        >
          {submitting ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Verifying proof...
            </>
          ) : (
            <>
              <ShieldCheck className="h-4 w-4" />
              Submit proof &amp; continue
            </>
          )}
        </button>

        {onSkip && (
          <button
            type="button"
            onClick={onSkip}
            className="rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-600 transition-colors hover:bg-slate-50 hover:text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
          >
            Do later
          </button>
        )}
      </div>
    </form>
  );
}
