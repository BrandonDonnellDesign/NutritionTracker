'use client';

import React, { useEffect, useState } from 'react';
import { signIn, signOut, signUp, useSession } from '@/lib/auth-client';
import {
  collectLocalSnapshot,
  hasImported,
  hasLocalGuestData,
  markImported,
} from '@/lib/sync/local-snapshot';

interface AccountControlsProps {
  onAuthChange?: (signedIn: boolean) => void;
}

export function AccountControls({ onAuthChange }: AccountControlsProps) {
  const [configured, setConfigured] = useState(false);

  useEffect(() => {
    let cancelled = false;
    fetch('/api/account/status')
      .then((response) => response.json())
      .then((body) => {
        if (!cancelled) setConfigured(Boolean(body.configured));
      })
      .catch(() => {
        if (!cancelled) setConfigured(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  if (!configured) {
    return null;
  }

  return <ConfiguredAccountControls onAuthChange={onAuthChange} />;
}

function ConfiguredAccountControls({ onAuthChange }: AccountControlsProps) {
  const { data: session, isPending } = useSession();
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [importDismissed, setImportDismissed] = useState(false);

  useEffect(() => {
    onAuthChange?.(Boolean(session?.user));
  }, [session, onAuthChange]);

  const importPrompt = Boolean(
    session?.user?.id &&
      !importDismissed &&
      !hasImported(session.user.id) &&
      hasLocalGuestData()
  );

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError(null);

    try {
      if (mode === 'signup') {
        const result = await signUp.email({ name: name || email, email, password });
        if (result.error) throw new Error(result.error.message || 'Unable to create account');
      } else {
        const result = await signIn.email({ email, password });
        if (result.error) throw new Error(result.error.message || 'Unable to sign in');
      }
      setOpen(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed');
    } finally {
      setBusy(false);
    }
  };

  const handleImport = async () => {
    if (!session?.user?.id) return;
    setBusy(true);
    try {
      const snapshot = collectLocalSnapshot();
      const response = await fetch('/api/sync/import', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(snapshot),
      });
      if (!response.ok) {
        throw new Error('Could not import local data');
      }
      markImported(session.user.id);
      setImportDismissed(true);
      window.location.reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Import failed');
    } finally {
      setBusy(false);
    }
  };

  const skipImport = () => {
    if (session?.user?.id) markImported(session.user.id);
    setImportDismissed(true);
  };

  return (
    <div className="flex min-w-0 items-center gap-2">
      {session?.user ? (
        <>
          <span className="hidden max-w-40 truncate text-xs text-[var(--muted)] sm:inline">{session.user.email}</span>
          <button
            type="button"
            className="btn-secondary h-10 px-3 text-xs"
            onClick={() => void signOut()}
          >
            Sign out
          </button>
        </>
      ) : (
        <button
          type="button"
          className="btn-secondary h-10 px-3 text-xs"
          onClick={() => setOpen(true)}
        >
          Sign in
        </button>
      )}

      {open && (
        <div className="fixed inset-0 z-50 flex items-end justify-center overlay p-4 sm:items-center">
          <form
            onSubmit={(event) => void handleSubmit(event)}
            className="surface w-full max-w-sm space-y-4 p-5"
            aria-labelledby="account-dialog-title"
          >
            <div>
              <h2 id="account-dialog-title" className="text-lg font-semibold text-[var(--text)]">
                {mode === 'signup' ? 'Create account' : 'Sign in'}
              </h2>
              <p className="mt-1 text-sm text-[var(--muted)]">
                {mode === 'signup'
                  ? 'Create an account to sync logs, goals, and preferences.'
                  : 'Sign in to sync your nutrition data across devices.'}
              </p>
            </div>
            {mode === 'signup' && (
              <div>
                <label htmlFor="account-name" className="label">Name</label>
                <input
                  id="account-name"
                  className="field"
                  placeholder="Name"
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                />
              </div>
            )}
            <div>
              <label htmlFor="account-email" className="label">Email</label>
              <input
                id="account-email"
                className="field"
                type="email"
                required
                placeholder="you@example.com"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
              />
            </div>
            <div>
              <label htmlFor="account-password" className="label">Password</label>
              <input
                id="account-password"
                className="field"
                type="password"
                required
                minLength={8}
                placeholder="At least 8 characters"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
              />
            </div>
            {error && <p role="alert" className="text-sm text-[var(--danger)]">{error}</p>}
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <button
                type="button"
                className="text-left text-xs font-semibold text-[var(--accent)]"
                onClick={() => setMode(mode === 'signup' ? 'signin' : 'signup')}
              >
                {mode === 'signup' ? 'Have an account? Sign in' : 'Need an account? Sign up'}
              </button>
              <div className="flex justify-end gap-2">
                <button type="button" className="btn-secondary" onClick={() => setOpen(false)}>Cancel</button>
                <button type="submit" disabled={busy || isPending} className="btn-primary">
                  {busy ? 'Working…' : 'Continue'}
                </button>
              </div>
            </div>
          </form>
        </div>
      )}

      {importPrompt && (
        <div className="fixed inset-0 z-50 flex items-end justify-center overlay p-4 sm:items-center">
          <div className="surface w-full max-w-sm space-y-4 p-5" role="dialog" aria-labelledby="import-dialog-title">
            <div>
              <h2 id="import-dialog-title" className="text-lg font-semibold text-[var(--text)]">Import local data?</h2>
              <p className="mt-2 text-sm text-[var(--muted)]">
                This browser has guest food logs or custom foods. Import them into your account?
                Later edits use last-write-wins per entry.
              </p>
            </div>
            {error && <p role="alert" className="text-sm text-[var(--danger)]">{error}</p>}
            <div className="flex justify-end gap-2">
              <button type="button" className="btn-secondary" onClick={skipImport}>Skip</button>
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleImport()}
                className="btn-primary"
              >
                Import
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
