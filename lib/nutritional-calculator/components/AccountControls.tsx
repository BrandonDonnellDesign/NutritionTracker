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
    <div className="flex items-center gap-2">
      {session?.user ? (
        <>
          <span className="hidden text-xs text-slate-500 sm:inline">{session.user.email}</span>
          <button
            type="button"
            className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold dark:border-slate-700"
            onClick={() => void signOut()}
          >
            Sign out
          </button>
        </>
      ) : (
        <button
          type="button"
          className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold dark:border-slate-700"
          onClick={() => setOpen(true)}
        >
          Sign in
        </button>
      )}

      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <form
            onSubmit={(event) => void handleSubmit(event)}
            className="w-full max-w-sm space-y-3 rounded-2xl bg-white p-5 dark:bg-slate-900"
          >
            <h2 className="text-lg font-semibold">{mode === 'signup' ? 'Create account' : 'Sign in'}</h2>
            {mode === 'signup' && (
              <input
                className="w-full rounded-lg border px-3 py-2 text-sm"
                placeholder="Name"
                value={name}
                onChange={(event) => setName(event.target.value)}
              />
            )}
            <input
              className="w-full rounded-lg border px-3 py-2 text-sm"
              type="email"
              required
              placeholder="Email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
            />
            <input
              className="w-full rounded-lg border px-3 py-2 text-sm"
              type="password"
              required
              minLength={8}
              placeholder="Password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
            />
            {error && <p className="text-sm text-red-600">{error}</p>}
            <div className="flex justify-between gap-2">
              <button type="button" className="text-xs" onClick={() => setMode(mode === 'signup' ? 'signin' : 'signup')}>
                {mode === 'signup' ? 'Have an account? Sign in' : 'Need an account? Sign up'}
              </button>
              <div className="flex gap-2">
                <button type="button" onClick={() => setOpen(false)}>Cancel</button>
                <button type="submit" disabled={busy || isPending} className="rounded-lg bg-emerald-500 px-3 py-1 text-white">
                  {busy ? 'Working…' : 'Continue'}
                </button>
              </div>
            </div>
          </form>
        </div>
      )}

      {importPrompt && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-sm space-y-3 rounded-2xl bg-white p-5 dark:bg-slate-900">
            <h2 className="text-lg font-semibold">Import local data?</h2>
            <p className="text-sm text-slate-600 dark:text-slate-400">
              This browser has guest food logs or custom foods. Import them into your account?
              Later edits use last-write-wins per entry.
            </p>
            {error && <p className="text-sm text-red-600">{error}</p>}
            <div className="flex justify-end gap-2">
              <button type="button" onClick={skipImport}>Skip</button>
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleImport()}
                className="rounded-lg bg-emerald-500 px-3 py-1 text-white"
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
