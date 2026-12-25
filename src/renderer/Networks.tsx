import { useState } from 'react';
import { formatInteger, formatSpeed } from '../shared/format';
import type { NetLinkInfo } from '../shared/types';
import { store, useStore } from './store';
import { t } from '../shared/i18n';

const KIND: Record<string, string> = { ethernet: t('Cable'), wifi: t('Wi-Fi'), mobile: t('Mobile network'), vpn: 'VPN', virtual: t('Virtual adapter'), test: t('Test'), other: t('Other') };

function independence(link: NetLinkInfo, links: NetLinkInfo[]): string {
  if (link.virtual && link.kind !== 'test') return t('Virtual: uses another network underneath');
  if (link.noGain) return t('Measured: no gain from combining');
  const peers = links.filter((other) => other.group === link.group && other.id !== link.id && !other.virtual);
  if (peers.length > 0) return t('Same access as {0}', peers[0].name);
  return link.publicIp ? t('Independent (its own public IP)') : t('Looks independent');
}

export function NetworksView() {
  const state = useStore();
  const { links, independent, combined } = state.net;
  const [checking, setChecking] = useState(false);
  const [checkError, setCheckError] = useState('');
  const [confirming, setConfirming] = useState(false);
  const usable = independent >= 2;

  const check = async () => {
    setConfirming(false);
    setChecking(true);
    setCheckError('');
    try {
      await window.velocity.call('net.checkPublic');
      store.net = await window.velocity.call('net.list');
    } catch (failure) {
      setCheckError((failure as Error).message);
    } finally {
      setChecking(false);
    }
  };

  return (
    <div className="page">
      <section className="net-head">
        <div>
          <span className="kpi-label">{t('Velocity\'s combined speed now')}</span>
          <div className="hero-value num">{formatSpeed(combined)}</div>
        </div>
        <p className="statement">
          {links.length === 0
            ? t('No network with internet access was found.')
            : usable
              ? t('{0} independent connections found. Downloads with several connections spread their parts across them, in proportion to the measured speed.', independent)
              : t('Only one internet connection was found, so there is nothing to combine. Connect a second real network, such as a phone hotspot, to use both.')}
        </p>
      </section>

      <section className="panel" aria-label={t('Networks found')}>
        <table className="table">
          <thead>
            <tr>
              <th scope="col">{t('Network')}</th>
              <th scope="col">{t('Type')}</th>
              <th scope="col">{t('Address')}</th>
              <th scope="col">{t('Status')}</th>
              <th scope="col" className="r">{t('Adapter capacity')}</th>
              <th scope="col" className="r">Velocity</th>
              <th scope="col" className="r">{t('All of Windows')}</th>
              <th scope="col" className="r">{t('Connections')}</th>
            </tr>
          </thead>
          <tbody>
            {links.map((link) => (
              <tr key={link.id}>
                <td><i className="dot" style={{ background: store.linkColor(link.id) }} /> {link.name}</td>
                <td>{KIND[link.kind] ?? t('Other')}</td>
                <td className="mono">{link.ipv4 || link.ipv6}{link.publicIp ? <span className="muted"> {t('public')} {link.publicIp}</span> : null}</td>
                <td>{independence(link, links)}</td>
                <td className="r num">{link.nominal > 0 ? `${formatInteger((link.nominal * 8) / 1e6)} Mbit/s` : '—'}</td>
                <td className="r num">{formatSpeed(link.speed)}</td>
                <td className="r num">{formatSpeed(link.osSpeed)}</td>
                <td className="r num">{link.connections}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {links.length === 0 ? <p className="muted pad">{t('Check the cable or the Wi-Fi. The list updates by itself.')}</p> : null}
      </section>

      <section className="two">
        <div className="panel prose">
          <h3>{t('How Velocity uses two networks')}</h3>
          <p>{t('Each connection is tied to one network. Different parts of the file arrive through different paths, and the faster network ends up doing more of the work. If one drops, the others finish what was left.')}</p>
          <p>{t('No Windows route or setting is changed. This only applies to Velocity\'s own connections.')}</p>
          <p>{t('It only works when the server accepts partial requests. A single connection is not split between networks.')}</p>
          <p>{t('Two networks on the same router share the same internet. Velocity uses only one of them and, if combining does not raise the measured speed, stops using the second.')}</p>
        </div>
        <div className="panel prose">
          <h3>{t('Check whether the networks are really independent')}</h3>
          <p>{t('Networks behind the same provider cannot always be told apart locally. This check asks the external service api.ipify.org for the public IP of each network. That service receives your IP address. It only runs when you ask.')}</p>
          {confirming ? (
            <div className="actions">
              <button type="button" className="btn primary" onClick={() => void check()}>{t('Query api.ipify.org')}</button>
              <button type="button" className="btn" onClick={() => setConfirming(false)}>{t('Not now')}</button>
            </div>
          ) : (
            <button type="button" className="btn" disabled={checking} onClick={() => setConfirming(true)}>{checking ? t('Checking…') : t('Check the public IP of each network')}</button>
          )}
          {checkError ? <p className="form-error" role="alert">{checkError}</p> : null}
          <h3 className="after">{t('What about real bonding?')}</h3>
          <p>{t('Combining networks in a single connection, as in calls or on servers without partial requests, needs a server on the other side: a bonding VPN such as Speedify or OpenMPTCPRouter. Velocity does not do that. If you use one of these services, it shows up here as a regular network and can be selected in Advanced mode.')}</p>
        </div>
      </section>
    </div>
  );
}
