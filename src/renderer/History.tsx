import { useEffect, useState } from 'react';
import { formatBytes, formatDate, formatSpeed } from '../shared/format';
import type { HistoryEntry } from '../shared/types';
import { IconButton } from './ui';
import { t } from '../shared/i18n';

const OUTCOME: Record<string, string> = { done: t('Finished'), failed: t('Failed'), cancelled: t('Cancelled') };

export function HistoryView() {
  const [entries, setEntries] = useState<HistoryEntry[] | null>(null);
  const [error, setError] = useState('');
  const [filter, setFilter] = useState('');
  const [confirm, setConfirm] = useState(false);

  const load = () => {
    setError('');
    window.velocity.call<HistoryEntry[]>('history.list', { limit: 1000 }).then(setEntries).catch((failure: Error) => setError(failure.message));
  };
  useEffect(load, []);

  if (error) {
    return (
      <div className="page">
        <p className="form-error" role="alert">{t('Could not open the history:')} {error}</p>
        <button type="button" className="btn" onClick={load}>{t('Try again')}</button>
      </div>
    );
  }
  if (entries === null) return <div className="page"><p className="muted" role="status">{t('Opening the history…')}</p></div>;
  const query = filter.trim().toLowerCase();
  const shown = entries.filter((entry) => !query || entry.name.toLowerCase().includes(query) || entry.server.toLowerCase().includes(query));

  return (
    <div className="page">
      {entries.length === 0 ? (
        <div className="empty">
          <h2>{t('The history is empty')}</h2>
          <p>{t('Finished, failed and cancelled downloads show up here. Only the server is saved, never the full address.')}</p>
        </div>
      ) : (
        <>
          <div className="toolbar">
            <label className="sr" htmlFor="history-filter">{t('Filter the history')}</label>
            <input id="history-filter" placeholder={t('Filter by name or server')} value={filter} onChange={(event) => setFilter(event.target.value)} />
            <span className="muted">{t('{0} of {1}', shown.length, entries.length)}</span>
            <span className="spacer" />
            {confirm ? (
              <>
                <button type="button" className="btn danger" onClick={() => void window.velocity.call('history.clear').then(() => { setEntries([]); setConfirm(false); })}>{t('Delete the history')}</button>
                <button type="button" className="btn" onClick={() => setConfirm(false)}>{t('Keep')}</button>
              </>
            ) : (
              <button type="button" className="btn" onClick={() => setConfirm(true)}>{t('Clear history')}</button>
            )}
          </div>
          <table className="table">
            <thead>
              <tr>
                <th scope="col">{t('File')}</th>
                <th scope="col">{t('Server')}</th>
                <th scope="col">{t('Result')}</th>
                <th scope="col" className="r">{t('Size')}</th>
                <th scope="col" className="r">{t('Average')}</th>
                <th scope="col" className="r">{t('Peak')}</th>
                <th scope="col">{t('When')}</th>
                <th scope="col"><span className="sr">{t('Actions')}</span></th>
              </tr>
            </thead>
            <tbody>
              {shown.map((entry, index) => (
                <tr key={`${entry.id}-${index}`}>
                  <td className="cell-name"><span className="ellipsis" title={entry.name}>{entry.name}</span></td>
                  <td className="muted">{entry.server}</td>
                  <td className={entry.outcome === 'failed' ? 'bad-text' : ''} title={entry.error}>
                    {OUTCOME[entry.outcome] ?? entry.outcome}
                    {entry.outcome === 'done' && entry.checksum === 'ok' ? t(', checksum matches') : ''}
                  </td>
                  <td className="r num">{entry.size >= 0 ? formatBytes(entry.size) : '—'}</td>
                  <td className="r num">{entry.outcome === 'done' ? formatSpeed(entry.average) : '—'}</td>
                  <td className="r num">{entry.outcome === 'done' ? formatSpeed(entry.max) : '—'}</td>
                  <td className="num">{formatDate(entry.at)}</td>
                  <td className="r">{entry.path ? <IconButton icon="folder" label={t('Show {0} in folder', entry.name)} onClick={() => void window.velocity.revealPath(entry.path)} /> : null}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}
    </div>
  );
}
