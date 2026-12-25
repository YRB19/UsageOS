import { useState, type FormEvent } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Eye, EyeOff, Lock } from 'lucide-react';
import { errorMessage, login } from '../lib/api';
import { Button, Logo, inputClass } from '../components/ui';
import { cn } from '../lib/utils';

export default function Login() {
  const qc = useQueryClient();
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!password || busy) return;
    setBusy(true);
    setError(null);
    try {
      await login(password);
      await qc.invalidateQueries();
    } catch (err) {
      setError(errorMessage(err, 'Could not sign in'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex min-h-dvh items-center justify-center px-4">
      <div className="w-full max-w-sm">
        <div className="mb-8 flex flex-col items-center gap-3 text-center">
          <Logo className="h-11 w-11 rounded-xl" />
          <h1 className="text-2xl font-semibold tracking-tight">UsageOS</h1>
          <p className="text-sm text-ink2">Enter your dashboard password to see your accounts.</p>
        </div>
        <form onSubmit={submit} className="rounded-2xl border border-line bg-surface p-5 shadow-card">
          <label htmlFor="pw" className="mb-2 block text-sm font-medium">
            Password
          </label>
          <div className="relative">
            <Lock size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink3" />
            <input
              id="pw"
              type={show ? 'text' : 'password'}
              autoFocus
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className={cn(inputClass, 'pl-9 pr-10', error && 'ring-danger focus:ring-danger')}
              aria-invalid={!!error}
            />
            <button
              type="button"
              onClick={() => setShow((s) => !s)}
              aria-label={show ? 'Hide password' : 'Show password'}
              className="absolute right-2 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-md text-ink3 hover:bg-track hover:text-ink"
            >
              {show ? <EyeOff size={15} /> : <Eye size={15} />}
            </button>
          </div>
          {error && (
            <p role="alert" className="mt-2 text-[13px] text-danger">
              {error}
            </p>
          )}
          <Button type="submit" variant="primary" className="mt-4 w-full" loading={busy} disabled={!password}>
            Unlock
          </Button>
          <p className="mt-3 text-center text-xs text-ink3">This device stays signed in for a year.</p>
        </form>
      </div>
    </div>
  );
}
