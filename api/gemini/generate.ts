import type { ServerResponse } from 'node:http';
import {
  handleVercelApiRoute,
  type VercelNodeRequest,
} from '../../src/utils/vercelApiHandler';

export default function handler(req: VercelNodeRequest, res: ServerResponse) {
  return handleVercelApiRoute('/api/gemini/generate', req, res);
}
