import { handleEleveLogin, type ApiNodeRequest } from '../../../src/utils/studentApiHandlers';
import type { ServerResponse } from 'node:http';

export default async function handler(req: ApiNodeRequest, res: ServerResponse) {
  return handleEleveLogin(req, res);
}
