import { useEffect, useState } from 'react';
import { AtSign, Check, Loader2, X } from 'lucide-react';
import { api, ApiError } from '../../lib/api';
import { setUsername } from '../../lib/player';
import { ActionButton } from '../ui';

const clean = (v: string) => v.replace(/[^A-Za-z0-9_]/g, '').slice(0, 16);

export const UsernameForm = ({ heading, sub, initial = '', onDone, onCancel }: {
  heading: string; sub: string; initial?: string; onDone?: (name: string) => void; onCancel?: () => void;
}) => {
  const [value, setValue] = useState(initial);
  const [check, setCheck] = useState<{ ok: boolean | null; msg: string }>({ ok: null, msg: '' });
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!value || value === initial) { setCheck({ ok: null, msg: '' }); return; }
    const t = setTimeout(async () => {
      try {
        const r = await api.checkUsername(value);
        setCheck({ ok: r.available, msg: r.available ? 'Available' : r.reason ?? 'Not available' });
      } catch { setCheck({ ok: null, msg: '' }); }
    }, 350);
    return () => clearTimeout(t);
  }, [value, initial]);

  const save = async () => {
    setBusy(true);
    try {
      const r = await api.claimUsername(value);
      setUsername(r.username);
      onDone?.(r.username);
    } catch (e) {
      setCheck({ ok: false, msg: e instanceof ApiError ? e.message : 'Could not save — try again.' });
    } finally { setBusy(false); }
  };

  return (
    <div data-testid="username-form" className="flex flex-col gap-2 rounded-2xl border border-lime/40 bg-lime/5 p-4">
      <div className="font-display text-base font-extrabold">{heading}</div>
      <p className="text-xs text-muted">{sub}</p>
      <div className="flex items-center rounded-xl border border-line bg-raised px-3 focus-within:border-lime">
        <AtSign className="h-4 w-4 text-muted" />
        <input data-testid="username-input" value={value} onChange={(e) => setValue(clean(e.target.value))} placeholder="your_name" autoCapitalize="off" autoCorrect="off" spellCheck={false}
          className="w-full select-text bg-transparent px-2 py-2.5 text-sm text-slate-100 outline-none placeholder:text-slate-500" />
        <span className="font-mono text-[11px] text-muted">{value.length}/16</span>
      </div>
      <p data-testid="username-status" role="status" className={`flex min-h-[16px] items-center gap-1 text-xs ${check.ok ? 'text-lime' : 'text-red-400'}`}>
        {check.ok === true && <Check className="h-3.5 w-3.5" />}{check.ok === false && <X className="h-3.5 w-3.5" />}{check.msg || <span className="text-muted">3–16 letters, numbers or _</span>}
      </p>
      <div className="flex gap-2">
        {onCancel && <ActionButton testid="username-cancel-button" onClick={onCancel}>Cancel</ActionButton>}
        <div className="flex-1">
          <ActionButton testid="username-save-button" variant="primary" onClick={save} disabled={busy || value.length < 3 || check.ok === false || value === initial}>
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />} Save username
          </ActionButton>
        </div>
      </div>
    </div>
  );
};
