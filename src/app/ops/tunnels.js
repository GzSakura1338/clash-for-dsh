import { readText } from '../../infra/fs-atomic.js';
import { parseYamlOr } from '../../infra/yaml.js';
import { validateTunnels } from '../../enhance/tunnels.js';

export async function tunnelsOf(deps) {
  const text = await readText(deps.paths.runtimePath);
  const config = text ? parseYamlOr(text, {}) : {};
  return validateTunnels(config);
}
