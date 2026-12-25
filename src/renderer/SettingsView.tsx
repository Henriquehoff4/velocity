import { useEffect, useState } from 'react';
import { formatPlain, parseSpeedInput } from '../shared/format';
import type { AdvancedSettings, CaptureState } from '../shared/types';
import { store, useStore } from './store';
import { t } from '../shared/i18n';

function mbValue(bps: number): string {
  return bps > 0 ? formatPlain(bps / (1024 * 1024)) : '';
}

function SpeedField({ label, value, onCommit, hint }: { label: string; value: number; onCommit: (bps: number) => void; hint: string }) {
  const [text, setText] = useState(mbValue(value));
  const [error, setError] = useState(false);
  useEffect(() => setText(mbValue(value)), [value]);
  return (
    <label className="field">
      {label}
      <input
        value={text}
        inputMode="decimal"
        aria-invalid={error}
        placeholder={t('No limit')}
        onChange={(event) => setText(event.target.value)}
        onBlur={() => {
          const parsed = parseSpeedInput(text);
          setError(parsed === null);
          if (parsed !== null) onCommit(parsed);
        }}
      />
      <small className={error ? 'bad-text' : 'muted'}>{error ? t('Enter a number in MB/s, such as 2.5.') : hint}</small>
    </label>
  );
}

function NumberField({ label, value, min, max, disabled, onCommit, hint }: { label: string; value: number; min: number; max: number; disabled?: boolean; onCommit: (value: number) => void; hint?: string }) {
  const [text, setText] = useState(String(value));
  useEffect(() => setText(String(value)), [value]);
  return (
    <label className="field">
      {label}
      <input
        type="number"
        min={min}
        max={max}
        value={text}
        disabled={disabled}
        onChange={(event) => setText(event.target.value)}
        onBlur={() => {
          const parsed = Math.max(min, Math.min(max, Number(text) || min));
          setText(String(parsed));
          onCommit(parsed);
        }}
      />
      {hint ? <small className="muted">{hint}</small> : null}
    </label>
  );
}

export function SettingsView() {
  const state = useStore();
  const settings = state.settings;
  const [capture, setCapture] = useState<CaptureState | null>(null);
  const [captureError, setCaptureError] = useState('');
  const [copied, setCopied] = useState('');
  useEffect(() => {
    void window.velocity.captureState().then(setCapture);
  }, []);
  if (!settings) return <div className="page"><p className="muted" role="status">{t('Opening the settings…')}</p></div>;
  const advanced = settings.advanced;
  const isAdvanced = settings.mode === 'advanced';
  const setAdvanced = (patch: Partial<AdvancedSettings>) => void store.saveSettings({ advanced: patch });
  const copy = (label: string, text: string) => {
    void window.velocity.writeClipboard(text);
    setCopied(label);
    setTimeout(() => setCopied(''), 1500);
  };
  const links = state.net.links;

  return (
    <div className="page settings">
      <section className="group">
        <h2>{t('Queue and destination')}</h2>
        <div className="grid">
          <div className="field wide">
            {t('Destination folder')}
            <div className="inline">
              <span className="path ellipsis" title={settings.folder}>{settings.folder}</span>
              <button type="button" className="btn" onClick={() => void window.velocity.pickFolder().then((folder) => { if (folder) void store.saveSettings({ folder }); })}>{t('Change folder')}</button>
            </div>
          </div>
          <NumberField label={t('Downloads at the same time')} value={settings.maxConcurrent} min={1} max={16} onCommit={(value) => void store.saveSettings({ maxConcurrent: value })} />
          <SpeedField label={t('Total limit, in MB/s')} value={settings.globalLimitBps} hint={t('Applies to all downloads together.')} onCommit={(value) => void store.saveSettings({ globalLimitBps: value })} />
          <SpeedField label={t('Limit in Economy mode, in MB/s')} value={advanced.ecoLimitBps} hint={t('Per download.')} onCommit={(value) => setAdvanced({ ecoLimitBps: value })} />
        </div>
        <label className="check"><input type="checkbox" checked={settings.autoResume} onChange={(event) => void store.saveSettings({ autoResume: event.target.checked })} /> {t('Resume downloads when Velocity opens')}</label>
        <label className="check"><input type="checkbox" checked={settings.notifications} onChange={(event) => void store.saveSettings({ notifications: event.target.checked })} /> {t('Notify me when a download finishes or stops')}</label>
      </section>

      <section className="group">
        <h2>{t('Advanced mode')}</h2>
        <p className="muted group-hint">{isAdvanced ? t('These values are in use.') : t('Only used in Advanced mode. Choose the mode in the sidebar.')}</p>
        <fieldset className="plain" disabled={!isAdvanced}>
          <div className="grid">
            <NumberField label={t('Maximum connections')} value={advanced.maxConnections} min={1} max={64} onCommit={(value) => setAdvanced({ maxConnections: value })} />
            <NumberField label={t('Minimum fragment, in KB')} value={advanced.minFragmentKiB} min={64} max={1048576} onCommit={(value) => setAdvanced({ minFragmentKiB: value })} />
            <NumberField label={t('Buffer per connection, in KB')} value={advanced.bufferKiB} min={64} max={4096} onCommit={(value) => setAdvanced({ bufferKiB: value })} />
            <SpeedField label={t('Limit per download, in MB/s')} value={advanced.limitBps} hint={t('Leave blank for no limit.')} onCommit={(value) => setAdvanced({ limitBps: value })} />
          </div>
          <label className="check"><input type="checkbox" checked={advanced.adaptive} onChange={(event) => setAdvanced({ adaptive: event.target.checked })} /> {t('Adjust connections based on measurements. When off, always uses the maximum above. A 429 from the server still reduces them.')}</label>
          <label className="check"><input type="checkbox" checked={advanced.verify} onChange={(event) => setAdvanced({ verify: event.target.checked })} /> {t('Read back and check the data on disk when finished')}</label>
          <label className="check"><input type="checkbox" checked={advanced.multiLink} onChange={(event) => setAdvanced({ multiLink: event.target.checked })} /> {t('Use more than one network')}</label>
          <label className="check"><input type="checkbox" checked={advanced.forceSharedLinks} onChange={(event) => setAdvanced({ forceSharedLinks: event.target.checked })} /> {t('Also use networks that seem to share the same access')}</label>
          {links.length > 0 ? (
            <div className="field wide">
              {t('Allowed networks (none selected: all physical ones)')}
              {links.map((link) => (
                <label key={link.id} className="check">
                  <input
                    type="checkbox"
                    checked={advanced.allowedLinks.includes(link.id)}
                    onChange={(event) => setAdvanced({ allowedLinks: event.target.checked ? [...advanced.allowedLinks, link.id] : advanced.allowedLinks.filter((id) => id !== link.id) })}
                  />
                  {link.name}
                </label>
              ))}
            </div>
          ) : null}
        </fieldset>
      </section>

      <section className="group">
        <h2>{t('Browser capture')}</h2>
        <p className="muted group-hint">{t('An extension for Chrome, Edge and similar browsers sends downloads here. Each one waits for your confirmation. Cookies are not sent, so sites that need a login may refuse the download.')}</p>
        <label className="check">
          <input
            type="checkbox"
            checked={capture?.enabled ?? false}
            onChange={(event) => {
              const enabled = event.target.checked;
              const previous = capture;
              setCaptureError('');
              if (capture) setCapture({ ...capture, enabled });
              window.velocity.captureSet(enabled).then(setCapture).catch((failure: Error) => {
                setCapture(previous);
                setCaptureError(failure.message);
              });
            }}
          />
          {t('Receive downloads from the extension')}
        </label>
        {captureError ? <p className="form-error" role="alert">{captureError}</p> : null}
        {capture?.enabled ? (
          <>
            <ol className="steps">
              <li>{t('Open')} <span className="mono">chrome://extensions</span>{t(', turn on developer mode and use Load unpacked.')}</li>
              <li>
                {t('Choose the folder')} <span className="mono path-inline">{capture.extensionPath}</span>{' '}
                <button type="button" className="link" onClick={() => copy('pasta', capture.extensionPath)}>{copied === 'pasta' ? t('Folder copied') : t('Copy folder')}</button>
              </li>
              <li>
                {t('In the extension options, enter port')} <span className="mono">{capture.port}</span> {t('and the access code.')}{' '}
                <button type="button" className="link" onClick={() => copy('codigo', capture.token)}>{copied === 'codigo' ? t('Code copied') : t('Copy code')}</button>
              </li>
            </ol>
            <button type="button" className="btn" onClick={() => void window.velocity.captureRotate().then(setCapture)}>{t('Generate a new code')}</button>
          </>
        ) : null}
      </section>

      <section className="group">
        <h2>{t('Optional tools')}</h2>
        <p className="muted group-hint">{t('aria2 handles torrents and magnet links. yt-dlp downloads videos from pages, and ffmpeg joins audio and video. http and https downloads use Velocity\'s own engine and do not need them.')}</p>
        <table className="table compact">
          <thead><tr><th scope="col">{t('Tool')}</th><th scope="col">{t('Status')}</th><th scope="col">{t('Version')}</th></tr></thead>
          <tbody>
            {state.tools.length === 0 ? <tr><td colSpan={3} className="muted">{t('Looking for the tools…')}</td></tr> : null}
            {state.tools.map((tool) => (
              <tr key={tool.name}>
                <td className="mono">{tool.name}</td>
                <td className={tool.available ? '' : 'bad-text'}>{tool.available ? (tool.bundled ? t('Included with Velocity') : t('Found on this computer')) : t('Not found')}</td>
                <td className="muted ellipsis version">{tool.version}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </div>
  );
}
