import { useState } from 'react';
import { formatSpeed } from '../shared/format';
import type { Mode } from '../shared/types';
import { DownloadsView } from './Downloads';
import { HistoryView } from './History';
import { NetworksView } from './Networks';
import { SettingsView } from './SettingsView';
import { Logo } from './ui';
import { store, useStore } from './store';
import { t } from '../shared/i18n';

type View = 'downloads' | 'networks' | 'history' | 'settings';

const NAV: { id: View; label: string }[] = [
  { id: 'downloads', label: t('Downloads') },
  { id: 'networks', label: t('Networks') },
  { id: 'history', label: t('History') },
  { id: 'settings', label: t('Settings') },
];

export const MODES: { id: Mode; label: string; hint: string }[] = [
  { id: 'auto', label: t('Automatic'), hint: t('Measures and adjusts the connections by itself.') },
  { id: 'turbo', label: t('Turbo'), hint: t('Up to 32 connections. Ramps up faster and backs off if the server complains.') },
  { id: 'eco', label: t('Economy'), hint: t('Up to 2 connections, with a bandwidth limit.') },
  { id: 'advanced', label: t('Advanced'), hint: t('You set connections, limits and networks in Settings.') },
];

export function App() {
  const state = useStore();
  const [view, setView] = useState<View>('downloads');
  const mode = state.settings?.mode ?? 'auto';
  const items = [...state.items.values()];
  const anyRunning = items.some((item) => item.status === 'running' || item.status === 'queued');
  const anyPaused = items.some((item) => item.status === 'paused');
  const running = items.filter((item) => item.status === 'running').length;

  return (
    <div className="shell">
      <aside className="side">
        <div className="brand">
          <Logo />
          <span>Velocity</span>
        </div>
        <nav aria-label={t('Sections')}>
          {NAV.map((entry) => (
            <button key={entry.id} type="button" className={`nav-item${view === entry.id ? ' on' : ''}`} aria-current={view === entry.id ? 'page' : undefined} onClick={() => setView(entry.id)}>
              {entry.label}
              {entry.id === 'downloads' && running > 0 ? <span className="nav-count">{running}</span> : null}
            </button>
          ))}
        </nav>
        <fieldset className="modes">
          <legend>{t('Speed mode')}</legend>
          {MODES.map((entry) => (
            <label key={entry.id} className={`mode${mode === entry.id ? ' on' : ''}`}>
              <input type="radio" name="mode" value={entry.id} checked={mode === entry.id} onChange={() => void store.saveSettings({ mode: entry.id })} />
              <span>{entry.label}</span>
            </label>
          ))}
          <p className="mode-hint">{MODES.find((entry) => entry.id === mode)?.hint}</p>
        </fieldset>
      </aside>
      <header className="top">
        <h1>{NAV.find((entry) => entry.id === view)?.label}</h1>
        <div className="top-right">
          <div className="top-speed" aria-live="off">
            <span className="muted">{t('Total now')}</span>
            <strong className="num">{formatSpeed(state.total)}</strong>
          </div>
          {view === 'downloads' ? (
            <>
              <button type="button" className="btn" disabled={!anyRunning} onClick={() => void window.velocity.call('pauseAll')}>{t('Pause all')}</button>
              <button type="button" className="btn" disabled={!anyPaused} onClick={() => void window.velocity.call('resumeAll')}>{t('Resume all')}</button>
            </>
          ) : null}
        </div>
      </header>
      <main className="sheet">
        {state.engineDown ? <div className="banner bad" role="alert">{t('The download engine stopped and is restarting. Downloads will carry on from where they were.')}</div> : null}
        {state.loadError ? (
          <div className="banner bad" role="alert">
            {t('Could not load the data:')} {state.loadError}
            <button type="button" className="btn" onClick={() => void store.load()}>{t('Try again')}</button>
          </div>
        ) : null}
        {view === 'downloads' ? <DownloadsView /> : null}
        {view === 'networks' ? <NetworksView /> : null}
        {view === 'history' ? <HistoryView /> : null}
        {view === 'settings' ? <SettingsView /> : null}
      </main>
    </div>
  );
}
