import { useMutation } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { api } from '../api/endpoints';
import { useI18n } from '../i18n/I18nProvider';
import { loadPasswordScorer, MIN_LENGTH, REQUIRED_SCORE } from '../lib/passwordStrength';

/* Form pieces shared by sign-in, registration and password reset. */

export type FieldProps = {
  label: string;
  name: string;
  type?: string;
  autoComplete: string;
  minLength?: number;
  maxLength?: number;
  hint?: string;
  onChange?: (value: string) => void;
  describedBy?: string;
};

export function Field({ label, name, type = 'text', autoComplete, minLength, maxLength, hint, onChange, describedBy }: FieldProps) {
  const hintId = hint ? `${name}-hint` : undefined;
  const described = [hintId, describedBy].filter(Boolean).join(' ') || undefined;
  return (
    <div>
      <label htmlFor={name} className="mb-1.5 block text-sm font-medium">
        {label}
      </label>
      <input
        id={name}
        name={name}
        type={type}
        required
        autoComplete={autoComplete}
        minLength={minLength}
        maxLength={maxLength}
        aria-describedby={described}
        onChange={onChange ? (event) => onChange(event.target.value) : undefined}
        className="field"
      />
      {hint && (
        <p id={hintId} className="mt-1 text-xs text-muted">
          {hint}
        </p>
      )}
    </div>
  );
}

export function usePasswordScore(password: string): number | null {
  const [score, setScore] = useState<number | null>(null);
  useEffect(() => {
    if (!password) {
      setScore(null);
      return undefined;
    }
    let current = true;
    void loadPasswordScorer().then((check) => {
      if (current) setScore(check(password));
    });
    return () => {
      current = false;
    };
  }, [password]);
  return score;
}

/** Four segments filled by the zxcvbn score, with a plain-language next step underneath. */
export function StrengthMeter({ password, score }: { password: string; score: number | null }) {
  const { t } = useI18n();
  const shown = password ? (score ?? 0) : null;
  const strong = shown !== null && shown >= REQUIRED_SCORE && password.length >= MIN_LENGTH;
  const tone = shown === null ? '' : strong ? 'bg-cheap' : shown >= 2 ? 'bg-muted' : 'bg-dear';
  const advice =
    !password
      ? t.auth.strengthTip
      : password.length < MIN_LENGTH
        ? t.auth.strengthTooShort(MIN_LENGTH - password.length)
        : strong
          ? t.auth.strengthOk
          : t.auth.strengthTip;
  return (
    <div id="password-strength" className="-mt-3">
      <div className="flex gap-1" aria-hidden="true">
        {[1, 2, 3, 4].map((segment) => (
          <span key={segment} className={`h-1 flex-1 ${shown !== null && shown >= segment ? tone : 'bg-rule'}`} />
        ))}
      </div>
      <p aria-live="polite" className="mt-1 text-xs text-muted">
        {shown !== null && (
          <span className="font-medium text-ink">
            {t.auth.strengthLabel}: {t.auth.strength[shown] ?? ''}.{' '}
          </span>
        )}
        {advice}
      </p>
    </div>
  );
}

/** "Saada uuesti": one more verification email; it turns into "Saadetud" once sent. */
export function ResendVerification({ email }: { email: string }) {
  const { t } = useI18n();
  const resend = useMutation({ mutationFn: () => api.resendVerification(email) });
  return (
    <button type="button" className="button-quiet mt-6 h-11" disabled={resend.isPending || resend.isSuccess} onClick={() => resend.mutate()}>
      {resend.isSuccess ? t.setupPhone.verifySent : t.setupPhone.verifyResend}
    </button>
  );
}
