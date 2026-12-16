import { createImaService } from './lib/service.js';
import { createImaTools } from './lib/tools.js';
import { registerImaRoute } from './lib/route.js';

export const inject = ['tools', 'connection'];

export function apply(ctx, config = {}) {
  const service = createImaService(ctx, config);
  for (const tool of createImaTools(ctx, config, { service })) {
    ctx.effect(() => ctx.tools.register(tool), `dsh-tencent-ima: ${tool.name}`);
  }
  ctx.effect(() => registerImaRoute(ctx, config, service), 'dsh-tencent-ima: http route');
  ctx.effect(() => {
    service.indexer.start();
    return () => service.indexer.stop();
  }, 'dsh-tencent-ima: local index heartbeat');
  ctx.logger?.info?.('dsh-tencent-ima: 10 tools + Web route /api/dsh-ima + local index registered');
}
