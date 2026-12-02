import { ClashProxyError } from '../infra/errors.js';

export class ControllerClient {
  #baseUrl;
  #secret;
  #timeoutMs;
  #fetch;

  constructor({ baseUrl, secret = '', timeoutMs = 5000, fetchImpl = fetch } = {}) {
    this.#baseUrl = String(baseUrl || '').replace(/\/+$/, '');
    this.#secret = secret;
    this.#timeoutMs = timeoutMs;
    this.#fetch = fetchImpl;
  }

  get baseUrl() {
    return this.#baseUrl;
  }

  get(path) {
    return this.request('GET', path);
  }

  put(path, body) {
    return this.request('PUT', path, body);
  }

  post(path, body) {
    return this.request('POST', path, body);
  }

  patch(path, body) {
    return this.request('PATCH', path, body);
  }

  delete(path) {
    return this.request('DELETE', path);
  }

  async request(method, path, body) {
    if (!this.#baseUrl) throw new ClashProxyError('E_CONTROLLER_UNREACHABLE', 'controller base url is empty');
    const url = `${this.#baseUrl}${path}`;
    const headers = { 'accept': 'application/json' };
    if (body !== undefined) headers['content-type'] = 'application/json';
    if (this.#secret) headers.authorization = `Bearer ${this.#secret}`;

    let response;
    try {
      response = await this.#fetch(url, {
        method,
        headers,
        body: body === undefined ? undefined : JSON.stringify(body),
        signal: AbortSignal.timeout(this.#timeoutMs),
      });
    } catch (err) {
      if (err.name === 'TimeoutError' || err.name === 'AbortError') {
        throw new ClashProxyError('E_CONTROLLER_TIMEOUT', `controller timed out after ${this.#timeoutMs}ms`);
      }
      throw new ClashProxyError('E_CONTROLLER_UNREACHABLE', `controller unreachable: ${method} ${path}`);
    }
    if (!response.ok) {
      throw new ClashProxyError('E_CONTROLLER_HTTP', `controller responded ${response.status} for ${method} ${path}`);
    }
    const text = await response.text();
    if (!text) return undefined;
    try {
      return JSON.parse(text);
    } catch (err) {
      throw new ClashProxyError('E_CONTROLLER_HTTP', `controller sent invalid JSON for ${method} ${path}`, err);
    }
  }
}
