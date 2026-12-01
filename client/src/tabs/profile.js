// tabs/profile.js — ported verbatim from the legacy bundle; keep the rendering
// structure intact. Cross-module references are resolved through imports.

import { SUB_URL_PATTERN } from '../core.js';
import { Glyph } from '../glyphs.js';
import { cx, useResource } from '../hooks.js';
import { normalizeError, normalizeSubscription } from '../normalize.js';
import { Button, Card, CardError, Chip, Input, LabelText } from '../primitives.js';
import { Fragment, createElement, useCallback, useState } from '../react.js';
import { formatAge } from '../text.js';
import { apiGet, apiPost, failure } from '../transport.js';
export function SubscriptionPage(props) {
  var t = props.t;
  var [urlValue, setUrlValue] = useState('');
  var [actionError, setActionError] = useState(null);
  var [saving, setSaving] = useState(false);
  var [refreshing, setRefreshing] = useState(false);

  var resource = useResource(useCallback(function () {
    return apiGet('/subscription');
  }, [props.refreshToken]), [props.refreshToken]);

  var subscription = normalizeSubscription(resource.data) || { configured: false, host: '', updatedAt: null, profilePath: '' };
  var host = subscription.host || '';
  var configured = subscription.configured;
  var updatedAge = subscription.updatedAt ? formatAge(t, subscription.updatedAt) : t('noneDash');
  var profileFileName = subscription.profilePath
    ? String(subscription.profilePath).split('/').filter(Boolean).pop() || t('subProfileFileName')
    : t('subProfileFileName');

  function refreshProfile() {
    if (refreshing) return;
    setRefreshing(true);
    setActionError(null);
    apiPost('/subscription/refresh').then(function (result) {
      setRefreshing(false);
      if (result && result.ok) {
        props.notice('success', t('subscriptionUpdated'));
        resource.reload();
        props.refreshStatus();
      } else {
        setActionError(normalizeError(result && result.error));
      }
    });
  }

  function saveUrl(kind) {
    var url = urlValue.trim();
    if (!SUB_URL_PATTERN.test(url)) {
      setActionError(failure('E_URL', t('urlInvalid')));
      return;
    }
    if (saving) return;
    setSaving(true);
    setActionError(null);
    apiPost('/subscription', { url: url }).then(function (result) {
      if (!result || !result.ok) {
        setSaving(false);
        setActionError(normalizeError(result && result.error));
        return null;
      }
      return apiPost('/subscription/refresh').then(function (refreshResult) {
        setSaving(false);
        if (refreshResult && refreshResult.ok) {
          props.notice('success', kind === 'new' ? t('subCreateDone') : t('subImportDone'));
        } else {
          props.notice('success', t('urlSaved'));
          if (refreshResult && refreshResult.error) {
            setActionError(normalizeError(refreshResult.error));
          }
        }
        setUrlValue('');
        resource.reload();
        props.refreshStatus();
      });
    });
  }

  return createElement(Fragment, null,
    createElement(CardError, { t: t, error: actionError, onDismiss: function () { setActionError(null); } }),
    createElement('div', { className: 'clash-proxy-sub-toolbar' },
      createElement(Input, {
        value: urlValue,
        onChange: function (event) { setUrlValue(event.target.value); },
        placeholder: t('subUrlLabel'),
        ariaLabel: t('subUrlLabel'),
        mono: true,
        onKeyDown: function (event) {
          if (event && event.key === 'Enter') saveUrl('import');
        }
      }),
      createElement(Button, {
        icon: 'nav-profiles',
        label: t('subImport'),
        busy: saving,
        onClick: function () { saveUrl('import'); }
      }),
      createElement(Button, {
        variant: 'primary',
        icon: 'check',
        label: t('subNew'),
        busy: saving,
        onClick: function () { saveUrl('new'); }
      })
    ),
    createElement(Card, { flush: true },
      createElement('div', { className: cx('clash-proxy-profile', configured ? 'is-configured' : null) },
        createElement('div', { className: 'clash-proxy-profile-top' },
          createElement('span', { className: 'clash-proxy-profile-drag' },
            createElement(Glyph, { name: 'drag', size: 13 })
          ),
          createElement('span', { className: 'clash-proxy-profile-name' },
            configured || host ? profileFileName : t('subEmpty')
          ),
          createElement(Button, {
            small: true,
            iconOnly: true,
            icon: 'refresh',
            label: t('refresh'),
            ariaLabel: t('refresh'),
            busy: refreshing,
            onClick: refreshProfile
          })
        ),
        createElement('div', { className: 'clash-proxy-profile-host' },
          createElement(LabelText, { value: host || t('noneDash'), wrap: true })
        ),
        createElement('div', { className: 'clash-proxy-profile-meta' },
          createElement(Chip, {
            label: configured ? t('subscriptionConfigured') : t('subscriptionNotConfigured'),
            tone: configured ? 'success' : 'warn'
          }),
          createElement('span', null, t('subscriptionUpdatedAt') + ' ' + updatedAge)
        ),
        subscription.profilePath ? createElement('div', { className: 'clash-proxy-profile-path' },
          t('settingsProfilePath') + '  ' + subscription.profilePath) : null,
        createElement('div', { className: 'clash-proxy-profile-usage' }, t('subUsageNote'))
      )
    ),
    createElement('div', { className: 'clash-proxy-ext-grid' },
      createElement(Card, {
        title: t('cardExtMerge'),
        icon: 'nav-settings',
        muted: true,
        actions: createElement(Chip, { label: t('chipMerge'), tone: 'muted' })
      },
        createElement('div', { className: 'clash-proxy-ext-note' }, t('extUnsupported'))
      ),
      createElement(Card, {
        title: t('cardExtScript'),
        icon: 'nav-settings',
        muted: true,
        actions: createElement(Chip, { label: t('chipScript'), tone: 'muted' })
      },
        createElement('div', { className: 'clash-proxy-ext-note' }, t('extUnsupported'))
      )
    )
  );
}

// ------------------------------------------------------------- connections page
