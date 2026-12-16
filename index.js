import { createImaService } from './lib/service.js';
import { createImaTools } from './lib/tools.js';
import { registerImaRoute, registerUploadRoute } from './lib/route.js';

export const inject = ['tools', 'connection'];

export function apply(ctx, config = {}) {
  const service = createImaService(ctx, config);
  const tools = createImaTools(ctx, config, { service });
  for (const tool of tools) {
    ctx.effect(() => ctx.tools.register(tool), `dsh-tencent-ima: ${tool.name}`);
  }
  ctx.effect(() => registerImaRoute(ctx, config, service), 'dsh-tencent-ima: http route');
  ctx.effect(() => registerUploadRoute(ctx, service), 'dsh-tencent-ima: upload route');
  ctx.effect(() => {
    service.indexer.start();
    return () => service.indexer.stop();
  }, 'dsh-tencent-ima: local index heartbeat');
  ctx.logger?.info?.(`dsh-tencent-ima: ${tools.length} tools + Web routes + local index registered`);
}
