import { ERROR_CODES } from '../src/infra/errors.js';
import { ERROR_STATUS } from '../src/host/routes/codes.js';
const known = new Set(ERROR_CODES);
const missing = Object.keys(ERROR_STATUS).filter((code) => !known.has(code));
const unmapped = ERROR_CODES.filter((code) => !(code in ERROR_STATUS));
console.log('codes:', ERROR_CODES.length, 'status:', Object.keys(ERROR_STATUS).length);
console.log('missing-in-codes:', missing.length ? missing : 'none');
console.log('unmapped:', unmapped.length ? unmapped : 'none');
process.exitCode = missing.length || unmapped.length ? 1 : 0;
