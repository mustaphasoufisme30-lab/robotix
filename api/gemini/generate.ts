import {
  handleVercelApiRoute,
  type VercelNodeRequest,
} from '../../src/utils/vercelApiHandler';
import type { ServerResponse } from 'node:http';

export default function handler(req: VercelNodeRequest, res: ServerResponse) {
  return handleVercelApiRoute('/api/gemini/generate', req, res);
}
