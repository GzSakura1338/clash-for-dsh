import { getRuleProviders, getProxyProviders, updateProxyProvider, updateRuleProvider } from '../../control/providers.js';

export function ruleProvidersOf(engine) {
  return getRuleProviders(engine.client);
}

export function proxyProvidersOf(engine) {
  return getProxyProviders(engine.client);
}

export function updateProviderOf(engine, name) {
  return updateRuleProvider(engine.client, name);
}

export function updateProxyProviderOf(engine, name) {
  return updateProxyProvider(engine.client, name);
}
