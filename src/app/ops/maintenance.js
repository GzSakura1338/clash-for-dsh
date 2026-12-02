import { updateGeo } from '../../control/configs.js';

export async function geoUpdate(deps, engine) {
  const result = await updateGeo(engine.client);
  deps.log.info('geo', 'geo database update requested from the controller');
  return result;
}
