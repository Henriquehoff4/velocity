import { useEffect, useMemo, useRef, useState, type DragEvent } from 'react';
import { formatBytes, formatEta, formatPercent, formatSpeed, splitSpeed } from '../shared/format';
import { extractLinks, safeDisplay } from '../shared/links';
import type { InspectResult, Item } from '../shared/types';
import { FragmentMap, SpeedChart } from './canvas';
import { store, useStore } from './store';
import { Icon, IconButton, Kpi } from './ui';
import { t } from '../shared/i18n';

const STATUS: Record<string, string> = {
  queued: t('Queued'),
  running: t('Downloading'),
  paused: t('Paused'),
  done: t('Finished'),
  failed: t('Failed'),
  'needs-link': t('Needs a new link'),
  'needs-auth': t('Needs a login'),
};

const PHASE: Record<string, string> = {
  connecting: t('Connecting'),
  downloading: t('Downloading'),
  verifying: t('Checking the data'),
  checksum: t('Checking the checksum'),
  finalizing: t('Finishing'),
  metadata: t('Fetching torrent details'),
};

const BOTTLENECK: Record<string, string> = {
  'server-limit': t('The server asked for fewer connections. Velocity reduced them and is waiting as long as the server asked.'),
  'speed-limit': t('You set a speed limit, and it is being reached.'),
  disk: t('The destination disk is limiting the speed: writing takes longer than receiving the data.'),
  link: t('Your connection is close to the capacity of the network adapter.'),
  saturated: t('More connections did not increase the speed. This is probably the limit of your internet or of the server.'),
};

const PRIORITY = [t('High'), t('Normal'), t('Low')];
const PRIORITY_LONG = [t('High priority'), t('Normal priority'), t('Low priority')];

function statusLine(item: Item): string {
  if (item.status === 'running') return PHASE[item.phase] ?? t('Downloading');
  return STATUS[item.status] ?? item.status;
}

function isActive(item: Item): boolean {
  return item.status === 'running';
}

export function DownloadsView() {
  const state = useStore();
  const items = state.ordered();
  const selected = state.items.get(state.selectedId);
  return (
    <div className="downloads">
      <LinkBar />
      <Captures />
      {items.length === 0 ? (
        <div className="empty">
          <h2>{t('No downloads in the queue')}</h2>
          <p>{t('Paste an http, https or magnet link above. Velocity identifies the file before starting and decides how many connections to use.')}</p>
        </div>
      ) : (
        <div className="split">
          <Queue items={items} />
          {selected ? <Detail item={selected} /> : <div className="detail-empty">{t('Choose a download to see its details.')}</div>}
        </div>
      )}
    </div>
  );
}

function Captures() {
  const state = useStore();
  if (state.captures.length === 0) return null;
  return (
    <ul className="captures" aria-label={t('Downloads captured from the browser')}>
      {state.captures.map((capture) => (
        <li key={capture.id}>
          <div className="preview-main">
            <strong className="ellipsis">{capture.name}</strong>
            <span className="muted ellipsis">{t('From the browser:')} {capture.display}</span>
          </div>
          <button type="button" className="btn primary" onClick={() => void window.velocity.captureAccept(capture.id).then(() => store.dropCapture(capture.id))}>{t('Download')}</button>
          <button type="button" className="btn" onClick={() => void window.velocity.captureReject(capture.id).then(() => store.dropCapture(capture.id))}>{t('Ignore')}</button>
        </li>
      ))}
    </ul>
  );
}

function LinkBar() {
  const state = useStore();
  const [text, setText] = useState('');
  const [previews, setPreviews] = useState<InspectResult[]>([]);
  const [inspecting, setInspecting] = useState(false);
  const [error, setError] = useState('');
  const [clip, setClip] = useState('');
  const [more, setMore] = useState(false);
  const [mirrors, setMirrors] = useState(false);
  const [checksum, setChecksum] = useState('');
  const [user, setUser] = useState('');
  const [password, setPassword] = useState('');
  const [priority, setPriority] = useState(1);
  const [folder, setFolder] = useState('');
  const [adding, setAdding] = useState(false);
  const dismissedClip = useRef('');
  const inspectRun = useRef(0);

  const links = useMemo(() => extractLinks(text), [text]);
  const effectiveFolder = folder || state.settings?.folder || '';

  useEffect(() => {
    const check = async () => {
      const value = await window.velocity.readClipboard();
      const found = extractLinks(value);
      const joined = found.join('\n');
      if (found.length > 0 && joined !== dismissedClip.current && joined !== text) setClip(joined);
      else setClip('');
    };
    void check();
    return window.velocity.onFocus(() => void check());
  }, [text]);

  useEffect(() => {
    if (links.length === 0) {
      setPreviews([]);
      setInspecting(false);
      return;
    }
    const run = ++inspectRun.current;
    setInspecting(true);
    const timer = setTimeout(() => {
      window.velocity
        .call<InspectResult[]>('inspect', { urls: links })
        .then((result) => {
          if (run === inspectRun.current) setPreviews(result);
        })
        .catch((failure: Error) => {
          if (run === inspectRun.current) setError(failure.message);
        })
        .finally(() => {
          if (run === inspectRun.current) setInspecting(false);
        });
    }, 350);
    return () => clearTimeout(timer);
  }, [links]);

  const paste = async () => {
    const value = await window.velocity.readClipboard();
    if (extractLinks(value).length === 0) {
      setError(t('There is no link on the clipboard.'));
      return;
    }
    setError('');
    dismissedClip.current = extractLinks(value).join('\n');
    setClip('');
    setText(value.trim());
  };

  const reset = () => {
    setText('');
    setChecksum('');
    setUser('');
    setPassword('');
    setMirrors(false);
    setPreviews([]);
  };

  const add = async (urls: string[], kind?: string) => {
    setAdding(true);
    setError('');
    try {
      await window.velocity.call('add', {
        urls,
        kind,
        mirrors: mirrors && urls.length > 1,
        checksum,
        user,
        password,
        priority,
        folder: effectiveFolder,
      });
      reset();
    } catch (failure) {
      setError((failure as Error).message);
    } finally {
      setAdding(false);
    }
  };

  const openTorrent = async () => {
    const file = await window.velocity.pickTorrent();
    if (!file) return;
    try {
      await window.velocity.call('add', { urls: [], torrentFile: file, folder: effectiveFolder, priority });
    } catch (failure) {
      setError((failure as Error).message);
    }
  };

  const pickFolder = async () => {
    const chosen = await window.velocity.pickFolder();
    if (chosen) setFolder(chosen);
  };

  const htmlOnly = previews.length === 1 && previews[0].ok && previews[0].html;

  return (
    <section className="linkbar" aria-label={t('Add a download')}>
      <div className="linkbar-row">
        <label className="sr" htmlFor="links">{t('Links to download')}</label>
        <textarea
          id="links"
          rows={Math.min(4, Math.max(1, text.split('\n').length))}
          placeholder={t('Paste one or more links here')}
          value={text}
          spellCheck={false}
          onChange={(event) => {
            setError('');
            setText(event.target.value);
          }}
          onKeyDown={(event) => {
            if (event.key === 'Enter' && !event.shiftKey && links.length > 0 && !adding) {
              event.preventDefault();
              void add(links);
            }
          }}
        />
        <button type="button" className="btn" onClick={() => void paste()}>{t('Paste')}</button>
        <button type="button" className="btn primary" disabled={links.length === 0 || adding} onClick={() => void add(links)}>
          {links.length > 1 && !mirrors ? t('Download {0} files', links.length) : t('Download')}
        </button>
      </div>
      {clip && links.length === 0 ? (
        <div className="clip">
          <span className="ellipsis">{t('Copied link:')} {extractLinks(clip).map(safeDisplay).join(', ')}</span>
          <button type="button" className="link" onClick={() => { setText(clip); setClip(''); dismissedClip.current = clip; }}>{t('Use this link')}</button>
          <button type="button" className="link" onClick={() => { dismissedClip.current = clip; setClip(''); }}>{t('Ignore')}</button>
        </div>
      ) : null}
      <div className="linkbar-meta">
        <button type="button" className="link folder" onClick={() => void pickFolder()} title={effectiveFolder}>
          <Icon name="folder" /> <span className="ellipsis">{t('Save to')} {effectiveFolder || t('Downloads')}</span>
        </button>
        <button type="button" className="link" aria-expanded={more} onClick={() => setMore(!more)}>{more ? t('Fewer options') : t('More options')}</button>
        <button type="button" className="link" onClick={() => void openTorrent()}>{t('Open .torrent file')}</button>
      </div>
      {more ? (
        <div className="more">
          <label className="field">
            {t('Priority')}
            <select value={priority} onChange={(event) => setPriority(Number(event.target.value))}>
              {PRIORITY.map((label, index) => <option key={label} value={index}>{label}</option>)}
            </select>
          </label>
          <label className="field wide">
            {t('Checksum (MD5, SHA-1, SHA-256 or SHA-512)')}
            <input value={checksum} spellCheck={false} onChange={(event) => setChecksum(event.target.value)} />
          </label>
          <label className="field">
            {t('User name')}
            <input value={user} autoComplete="off" onChange={(event) => setUser(event.target.value)} />
          </label>
          <label className="field">
            {t('Password')}
            <input type="password" value={password} autoComplete="off" onChange={(event) => setPassword(event.target.value)} />
          </label>
          <label className="check">
            <input type="checkbox" checked={mirrors} onChange={(event) => setMirrors(event.target.checked)} />
            {t('The links are mirrors of the same file')}
          </label>
        </div>
      ) : null}
      {error ? <p className="form-error" role="alert">{error}</p> : null}
      {inspecting ? <p className="muted inspecting" role="status">{links.length > 1 ? t('Identifying the files…') : t('Identifying the file…')}</p> : null}
      {!inspecting && previews.length > 0 ? (
        <ul className="previews" aria-label={t('Identified files')}>
          {previews.map((preview, index) => (
            <li key={`${preview.input}-${index}`}>
              {preview.ok ? (
                <>
                  <div className="preview-main">
                    <strong className="ellipsis">{preview.name}</strong>
                    <span className="muted ellipsis">{preview.server}</span>
                  </div>
                  <span className="num">{(preview.size ?? -1) >= 0 ? formatBytes(preview.size as number) : t('Unknown size')}</span>
                  <span className="tag">
                    {preview.kind === 'torrent'
                      ? preview.toolReady ? t('Torrent, through aria2') : t('Torrent, aria2 not available')
                      : preview.ranges ? t('Several connections, can resume') : t('One connection, cannot resume')}
                  </span>
                </>
              ) : (
                <>
                  <div className="preview-main">
                    <strong className="ellipsis">{preview.input || t('Invalid link')}</strong>
                    <span className="bad-text">{preview.message}</span>
                  </div>
                </>
              )}
            </li>
          ))}
        </ul>
      ) : null}
      {!inspecting && htmlOnly ? (
        <div className="html-choice" role="status">
          <span>{t('This link opens a page, not a file.')}</span>
          {previews[0].videoReady ? <button type="button" className="btn primary" onClick={() => void add(links, 'video')}>{t('Download the video on the page')}</button> : <span className="muted">{t('Install yt-dlp to download videos from pages.')}</span>}
          <button type="button" className="btn" onClick={() => void add(links)}>{t('Download the page')}</button>
        </div>
      ) : null}
    </section>
  );
}

function Queue({ items }: { items: Item[] }) {
  const state = useStore();
  const [dragId, setDragId] = useState('');
  const hasDone = items.some((item) => item.status === 'done');

  const onDrop = (event: DragEvent, targetId: string) => {
    event.preventDefault();
    if (!dragId || dragId === targetId) return;
    const active = items.filter((item) => item.status !== 'done').map((item) => item.id);
    const from = active.indexOf(dragId);
    const to = active.indexOf(targetId);
    if (from < 0 || to < 0) return;
    active.splice(to, 0, active.splice(from, 1)[0]);
    store.reorderLocal(active);
    void window.velocity.call('reorder', { ids: active });
    setDragId('');
  };

  return (
    <section className="queue" aria-label={t('Download queue')}>
      <ul>
        {items.map((item) => {
          const percent = item.size > 0 ? Math.min(1, item.done / item.size) : 0;
          return (
            <li
              key={item.id}
              className={`row${state.selectedId === item.id ? ' selected' : ''}${dragId === item.id ? ' dragging' : ''}`}
              draggable={item.status !== 'done'}
              onDragStart={() => setDragId(item.id)}
              onDragEnd={() => setDragId('')}
              onDragOver={(event) => event.preventDefault()}
              onDrop={(event) => onDrop(event, item.id)}
            >
              <button type="button" className="row-main" aria-current={state.selectedId === item.id ? 'true' : undefined} onClick={() => store.select(item.id)}>
                <span className="row-top">
                  {item.priority === 0 ? <span className="prio">{t('High')}</span> : item.priority === 2 ? <span className="prio low">{t('Low')}</span> : null}
                  <span className="row-name ellipsis">{item.name}</span>
                </span>
                <span className="bar" aria-hidden="true">
                  <span className={`bar-fill s-${item.status}`} style={{ transform: `scaleX(${item.status === 'done' ? 1 : percent})` }} />
                </span>
                <span className="row-bottom muted">
                  <span className={item.status === 'failed' || item.status === 'needs-link' || item.status === 'needs-auth' ? 'bad-text' : ''}>{statusLine(item)}</span>
                  <span className="num">{item.size > 0 ? t('{0} of {1}', formatBytes(item.done), formatBytes(item.size)) : item.done > 0 ? formatBytes(item.done) : ''}</span>
                  {isActive(item) ? <span className="num speed">{formatSpeed(item.speed)}</span> : null}
                  {isActive(item) ? <span className="num">{formatEta(item.eta)}</span> : null}
                </span>
              </button>
              <div className="row-actions">
                {item.status === 'running' || item.status === 'queued' ? <IconButton icon="pause" label={t('Pause {0}', item.name)} onClick={() => void window.velocity.call('pause', { id: item.id })} /> : null}
                {item.status === 'paused' ? <IconButton icon="play" label={t('Resume {0}', item.name)} onClick={() => void window.velocity.call('resume', { id: item.id })} /> : null}
                {item.status === 'failed' ? <IconButton icon="retry" label={t('Try {0} again', item.name)} onClick={() => void window.velocity.call('resume', { id: item.id })} /> : null}
                {item.status === 'done' ? <IconButton icon="folder" label={t('Show {0} in folder', item.name)} onClick={() => void window.velocity.revealPath(item.finalPath)} /> : null}
              </div>
            </li>
          );
        })}
      </ul>
      {hasDone ? <button type="button" className="link clear-done" onClick={() => void window.velocity.call('clearDone')}>{t('Remove finished downloads from the list')}</button> : null}
    </section>
  );
}

function Detail({ item }: { item: Item }) {
  const state = useStore();
  const speed = splitSpeed(item.speed);
  const series = state.series.get(item.id);
  const running = item.status === 'running';
  const live = running && item.phase === 'downloading';
  const links = item.links ?? [];
  const showLinks = links.length > 0 && running;
  const legend = links.filter((link) => link.connections > 0 || links.length > 1);

  return (
    <section className="detail" aria-label={t('Details of {0}', item.name)}>
      <header className="detail-head">
        <div className="detail-title">
          <h2 className="ellipsis" title={item.name}>{item.name}</h2>
          <p className="muted ellipsis">
            {item.display}
            {item.mirrors > 1 ? t(', plus {0} mirrors', item.mirrors) : item.mirrors === 1 ? t(', plus 1 mirror') : ''}
          </p>
        </div>
        <Actions item={item} />
      </header>

      <div className="kpis">
        <div className="kpi hero-kpi">
          <span className="kpi-label">{t('Now')}</span>
          <span className="hero-value num">{running ? speed.number : '0'}<small> {running ? speed.unit : 'B/s'}</small></span>
        </div>
        <div className="kpi-rest">
        <Kpi label={t('Average')} value={formatSpeed(item.average)} />
        <Kpi label={t('Peak')} value={formatSpeed(item.max)} />
        <Kpi label={t('Downloaded')} value={item.size > 0 ? formatPercent(item.status === 'done' ? item.size : item.done, item.size) : formatBytes(item.done)} unit={item.size > 0 ? t('{0} of {1}', formatBytes(item.status === 'done' ? item.size : item.done), formatBytes(item.size)) : undefined} />
        <Kpi label={t('Remaining')} value={running ? formatEta(item.eta) : '—'} />
        <Kpi label={t('Connections')} value={running ? String(item.connections) : '—'} unit={running && item.target > 0 ? t('target {0}', item.target) : undefined} />
        <Kpi label={t('Fragments')} value={running ? String(item.fragments) : '—'} />
        </div>
      </div>

      <Problem item={item} />

      {running && item.bottleneck ? <p className="insight"><strong>{t('Bottleneck.')}</strong> {BOTTLENECK[item.bottleneck]}</p> : null}
      {item.note ? <p className="insight">{item.note}</p> : null}
      {item.status === 'running' && !item.resumable ? <p className="insight">{t('This server does not accept partial requests. The download uses a single connection and starts over if it is interrupted.')}</p> : null}
      {item.status === 'done' ? <DoneSummary item={item} /> : null}

      {item.kind === 'http' ? (
        <div className="panel">
          <div className="panel-head">
            <h3>{t('File map')}</h3>
            <div className="legend">
              <span><i style={{ background: '#4f8a9e' }} /> {t('Written')}</span>
              {live ? legend.map((link) => <span key={link.id}><i style={{ background: store.linkColor(link.id) }} /> {link.name}</span>) : null}
              <span><i className="pending" /> {t('Remaining')}</span>
            </div>
          </div>
          <FragmentMap item={item} map={state.selectedId === item.id ? state.map : null} />
        </div>
      ) : (
        <p className="insight">{item.kind === 'torrent' ? t('Torrent downloaded with aria2. During the download your IP address is visible to other peers and parts of the file are sent to them. Uploading stops when it finishes.') : t('Video downloaded with yt-dlp, which picks the format and uses ffmpeg to join audio and video when it is available.')}</p>
      )}

      <div className="panel">
        <div className="panel-head">
          <h3>{t('Speed')}</h3>
          {series && series.links.size > 1 ? (
            <div className="legend">
              <span><i style={{ background: '#e6ecef' }} /> {t('Total')}</span>
              {links.map((link) => <span key={link.id}><i style={{ background: store.linkColor(link.id) }} /> {link.name}</span>)}
            </div>
          ) : null}
        </div>
        <SpeedChart series={series} version={state.getVersion()} label={t('Current speed {0}, peak {1}, average {2}.', formatSpeed(running ? item.speed : 0), formatSpeed(item.max), formatSpeed(item.average))} />
      </div>

      {showLinks ? (
        <div className="panel">
          <div className="panel-head"><h3>{t('By network')}</h3></div>
          <table className="table compact">
            <thead>
              <tr><th scope="col">{t('Network')}</th><th scope="col" className="r">{t('Speed')}</th><th scope="col" className="r">{t('Connections')}</th></tr>
            </thead>
            <tbody>
              {links.map((link) => (
                <tr key={link.id}>
                  <td><i className="dot" style={{ background: store.linkColor(link.id) }} /> {link.name}{link.noGain ? <span className="muted"> {t('no measured gain, not in use')}</span> : null}</td>
                  <td className="r num">{formatSpeed(link.speed)}</td>
                  <td className="r num">{link.connections}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
    </section>
  );
}

function DoneSummary({ item }: { item: Item }) {
  const parts: string[] = [];
  if (item.verified) parts.push(t('The written data was read back from the disk and matches what was received.'));
  if (item.checksumState === 'ok') parts.push(t('The file matches the checksum.'));
  if (!item.verified && item.kind === 'http') parts.push(t('The data check was turned off.'));
  if (item.kind === 'http' && item.checksumState !== 'ok') parts.push(t('Without a checksum, there is no way to compare it with the publisher\'s original.'));
  return parts.length > 0 ? <p className="insight ok">{parts.join(' ')}</p> : null;
}

function Actions({ item }: { item: Item }) {
  const [confirm, setConfirm] = useState(false);
  useEffect(() => setConfirm(false), [item.id]);
  const call = (command: string, args: object = {}) => void window.velocity.call(command, { id: item.id, ...args });
  return (
    <div className="actions">
      {item.status === 'running' || item.status === 'queued' ? <button type="button" className="btn" onClick={() => call('pause')}><Icon name="pause" /> {t('Pause')}</button> : null}
      {item.status === 'paused' ? <button type="button" className="btn primary" onClick={() => call('resume')}><Icon name="play" /> {t('Resume')}</button> : null}
      {item.status === 'failed' ? <button type="button" className="btn primary" onClick={() => call('resume')}><Icon name="retry" /> {t('Try again')}</button> : null}
      {item.status !== 'done' ? (
        <>
          <label className="sr" htmlFor={`prio-${item.id}`}>{t('Priority')}</label>
          <select id={`prio-${item.id}`} className="select" value={item.priority} onChange={(event) => call('priority', { priority: Number(event.target.value) })}>
            {PRIORITY_LONG.map((label, index) => <option key={label} value={index}>{label}</option>)}
          </select>
          <IconButton icon="up" label={t('Move up in the queue')} onClick={() => call('move', { direction: 'up' })} />
          <IconButton icon="down" label={t('Move down in the queue')} onClick={() => call('move', { direction: 'down' })} />
          {confirm ? (
            <>
              <button type="button" className="btn danger" onClick={() => call('cancel')}>{t('Cancel and delete the partial file')}</button>
              <button type="button" className="btn" onClick={() => setConfirm(false)}>{t('Keep')}</button>
            </>
          ) : (
            <button type="button" className="btn" onClick={() => setConfirm(true)}><Icon name="close" /> {t('Cancel')}</button>
          )}
        </>
      ) : (
        <>
          <button type="button" className="btn" onClick={() => void window.velocity.revealPath(item.finalPath)}><Icon name="folder" /> {t('Show in folder')}</button>
          <button type="button" className="btn" onClick={() => call('remove')}>{t('Remove from the list')}</button>
        </>
      )}
    </div>
  );
}

function Problem({ item }: { item: Item }) {
  const [url, setUrl] = useState('');
  const [user, setUser] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    setUrl('');
    setUser('');
    setPassword('');
    setError('');
  }, [item.id]);

  if (item.status === 'failed') return <div className="problem" role="alert"><strong>{t('Could not finish.')}</strong> {item.errorMessage}</div>;
  if (item.status === 'needs-link') {
    return (
      <form
        className="problem"
        onSubmit={(event) => {
          event.preventDefault();
          setBusy(true);
          setError('');
          window.velocity
            .call('updateLink', { id: item.id, url })
            .catch((failure: Error) => setError(failure.message))
            .finally(() => setBusy(false));
        }}
      >
        <strong>{t('The link stopped working.')}</strong> {item.errorMessage} {t('What was already downloaded is still saved.')}
        <div className="problem-row">
          <label className="sr" htmlFor="new-link">{t('New link')}</label>
          <input id="new-link" value={url} placeholder={t('Paste the new link to the same file')} spellCheck={false} onChange={(event) => setUrl(event.target.value)} />
          <button type="submit" className="btn primary" disabled={busy || !url}>{t('Continue with this link')}</button>
        </div>
        {error ? <p className="form-error" role="alert">{error}</p> : null}
      </form>
    );
  }
  if (item.status === 'needs-auth') {
    return (
      <form
        className="problem"
        onSubmit={(event) => {
          event.preventDefault();
          void window.velocity.call('setAuth', { id: item.id, user, password }).catch((failure: Error) => setError(failure.message));
          setPassword('');
        }}
      >
        <strong>{t('The server asked for a login.')}</strong> {t('The password is protected by Windows on this computer and is only sent to this server.')}
        <div className="problem-row">
          <label className="sr" htmlFor="auth-user">{t('User name')}</label>
          <input id="auth-user" value={user} placeholder={t('User name')} autoComplete="off" onChange={(event) => setUser(event.target.value)} />
          <label className="sr" htmlFor="auth-pass">{t('Password')}</label>
          <input id="auth-pass" type="password" value={password} placeholder={t('Password')} autoComplete="off" onChange={(event) => setPassword(event.target.value)} />
          <button type="submit" className="btn primary" disabled={!user}>{t('Sign in and continue')}</button>
        </div>
        {error ? <p className="form-error" role="alert">{error}</p> : null}
      </form>
    );
  }
  return null;
}
