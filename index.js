import { createImaTools } from './lib/tools.js';
import { registerImaRoute } from './lib/route.js';

export const inject = ['tools', 'connection'];

export function apply(ctx, config = {}) {
  for (const tool of createImaTools(ctx, config)) {
    ctx.effect(() => ctx.tools.register(tool), `dsh-tencent-ima: ${tool.name}`);
  }
  ctx.effect(() => registerImaRoute(ctx, config), 'dsh-tencent-ima: http route');
  ctx.logger?.info?.('dsh-tencent-ima: 8 tools + Web route /api/dsh-ima registered');
}
