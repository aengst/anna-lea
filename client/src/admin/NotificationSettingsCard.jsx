import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Bell,
  Check,
  ChevronDown,
  ChevronUp,
  Plus,
  Send,
  X,
} from 'lucide-react';
import { apiGet, apiPost, apiPut } from '../lib/api.js';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function NotificationSettingsCard() {
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [enabled, setEnabled] = useState(true);
  const [recipients, setRecipients] = useState([]);
  const [mailerStatus, setMailerStatus] = useState({ configured: false, host: null, from: null });
  const [inputValue, setInputValue] = useState('');
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    apiGet('/api/admin/settings')
      .then((data) => {
        const notif = data.settings?.notifications || {};
        setEnabled(notif.enabled !== false);
        setRecipients(Array.isArray(notif.recipients) ? notif.recipients : []);
        if (data.mailerStatus) setMailerStatus(data.mailerStatus);
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  async function saveNotifications(nextEnabled, nextRecipients, successText = 'Inställning sparad') {
    setSaving(true);
    setError('');
    setNotice('');
    try {
      const res = await apiPut('/api/admin/settings/notifications', {
        enabled: nextEnabled,
        recipients: nextRecipients,
      });
      setEnabled(res.value.enabled !== false);
      setRecipients(res.value.recipients || []);
      setNotice(successText);
    } catch (err) {
      setError(err.message || 'Kunde inte spara notifieringsinställningar.');
    } finally {
      setSaving(false);
    }
  }

  async function handleAddRecipients(e) {
    e.preventDefault();
    setError('');
    setNotice('');

    // Stöder både enstaka adress och flera separerade med kommatecken/semikolon/mellanslag
    const parts = inputValue
      .split(/[,;\s]+/)
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean);

    if (!parts.length) return;

    const invalid = parts.find((p) => !EMAIL_REGEX.test(p));
    if (invalid) {
      setError(`Ogiltig e-postadress: "${invalid}"`);
      return;
    }

    const merged = [...recipients];
    let addedCount = 0;
    for (const email of parts) {
      if (!merged.includes(email)) {
        merged.push(email);
        addedCount += 1;
      }
    }

    if (addedCount === 0) {
      setInputValue('');
      setNotice('Adressen finns redan i listan.');
      return;
    }

    setInputValue('');
    await saveNotifications(
      enabled,
      merged,
      addedCount === 1 ? 'E-postadress tillagd!' : `${addedCount} e-postadresser tillagda!`
    );
  }

  async function handleRemove(email) {
    const next = recipients.filter((r) => r !== email);
    await saveNotifications(enabled, next, `Tog bort ${email}`);
  }

  async function handleToggle(checked) {
    await saveNotifications(
      checked,
      recipients,
      checked ? 'E-postnotifieringar aktiverade.' : 'E-postnotifieringar pausade.'
    );
  }

  async function handleTestMail() {
    setTesting(true);
    setError('');
    setNotice('');
    try {
      const res = await apiPost('/api/admin/notifications/test', { recipients });
      setNotice(res.message || 'Testmail skickat!');
    } catch (err) {
      setError(err.message || 'Kunde inte skicka testmail.');
    } finally {
      setTesting(false);
    }
  }

  const summaryText = loading
    ? 'Laddar...'
    : !enabled
      ? 'Pausad'
      : recipients.length === 0
        ? 'Inga mottagare angivna'
        : `${recipients.length} ${recipients.length === 1 ? 'mottagare' : 'mottagare'}`;

  return (
    <div className="bg-white border border-stone-200">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="w-full px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 text-left hover:bg-stone-50/70 transition-colors"
      >
        <div className="flex flex-wrap items-center gap-2.5">
          <Bell className="w-4 h-4 text-stone-700 shrink-0" strokeWidth={1.6} />
          <span className="text-xs uppercase tracking-[0.16em] text-stone-900">
            E-postnotifieringar
          </span>
          <span
            className={`text-[11px] px-2 py-0.5 ${
              enabled && recipients.length > 0
                ? 'bg-emerald-100 text-emerald-900'
                : 'bg-stone-100 text-stone-600'
            }`}
          >
            {summaryText}
          </span>
          {!loading && !mailerStatus.configured && (
            <span className="inline-flex items-center gap-1 text-[11px] px-2 py-0.5 bg-amber-100 text-amber-900">
              <AlertTriangle className="w-3 h-3" />
              SMTP ej konfigurerad
            </span>
          )}
        </div>

        <span className="inline-flex items-center gap-1 text-xs text-stone-500">
          <span>{open ? 'Dölj' : 'Ändra'}</span>
          {open ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
        </span>
      </button>

      {open && (
        <div className="border-t border-stone-200 p-5 space-y-4">
          <p className="text-xs text-stone-500 leading-relaxed">
            Ange en eller flera e-postadresser som automatiskt får ett mail när en besökare skickar
            en beställning, förfrågan på unik ring, konstförfrågan eller kontaktmeddelande.
          </p>

          {!mailerStatus.configured && (
            <div className="bg-amber-50 border border-amber-200 text-amber-900 p-3.5 text-xs leading-relaxed space-y-1">
              <p className="font-medium flex items-center gap-1.5">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                E-postutskick (SMTP) är ännu inte konfigurerat på servern
              </p>
              <p>
                Du kan lägga in mottagaradresserna här redan nu — för att mail ska börja skickas
                behöver <code className="bg-amber-100 px-1">SMTP_HOST</code>,{' '}
                <code className="bg-amber-100 px-1">SMTP_USER</code> och{' '}
                <code className="bg-amber-100 px-1">SMTP_PASS</code> sättas i Portainer (se{' '}
                <em>docs/DEPLOYMENT.md</em>).
              </p>
            </div>
          )}

          <label className="inline-flex items-center gap-2.5 text-sm cursor-pointer">
            <input
              type="checkbox"
              checked={enabled}
              disabled={saving}
              onChange={(e) => handleToggle(e.target.checked)}
              className="w-4 h-4"
            />
            <span>Skicka e-post vid nya beställningar och frågor</span>
          </label>

          {/* Lista med mottagare */}
          <div className="space-y-2">
            <p className="text-[11px] uppercase tracking-wider text-stone-500">
              Mottagaradresser ({recipients.length})
            </p>
            {recipients.length === 0 ? (
              <p className="text-xs text-stone-400 italic">
                Inga e-postadresser tillagda ännu.
              </p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {recipients.map((email) => (
                  <span
                    key={email}
                    className="inline-flex items-center gap-2 bg-stone-100 border border-stone-200 px-3 py-1.5 text-xs text-stone-800"
                  >
                    <span>{email}</span>
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => handleRemove(email)}
                      title={`Ta bort ${email}`}
                      className="text-stone-500 hover:text-red-700"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </span>
                ))}
              </div>
            )}
          </div>

          {/* Lägg till en eller flera adresser */}
          <form onSubmit={handleAddRecipients} className="flex flex-col sm:flex-row gap-2">
            <input
              type="text"
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              placeholder="t.ex. annalea.oquist@gmail.com (flera med kommatecken)"
              className="flex-1 border border-stone-300 px-3 py-2 text-sm focus:outline-none focus:border-stone-700"
            />
            <button
              type="submit"
              disabled={saving || !inputValue.trim()}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2 bg-stone-900 text-white text-xs uppercase tracking-[0.16em] hover:bg-stone-800 disabled:opacity-40"
            >
              <Plus className="w-4 h-4" />
              <span>Lägg till</span>
            </button>
          </form>

          {/* Testmail & feedback */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-stone-100">
            <span className="text-[11px] text-stone-400">
              {mailerStatus.configured
                ? `Aktiv SMTP: ${mailerStatus.host} (${mailerStatus.from})`
                : 'Väntar på SMTP-inställningar i Portainer/.env'}
            </span>
            <button
              type="button"
              disabled={testing || !mailerStatus.configured || recipients.length === 0}
              onClick={handleTestMail}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 border border-stone-300 text-xs uppercase tracking-[0.14em] text-stone-800 hover:bg-stone-100 disabled:opacity-40"
            >
              <Send className="w-3.5 h-3.5" />
              <span>{testing ? 'Skickar...' : 'Skicka testmail'}</span>
            </button>
          </div>

          {error && <p className="text-xs text-red-700 bg-red-50 px-3 py-2">{error}</p>}
          {notice && (
            <p className="text-xs text-emerald-800 bg-emerald-50 px-3 py-2 flex items-center gap-1.5">
              <Check className="w-3.5 h-3.5" /> {notice}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
