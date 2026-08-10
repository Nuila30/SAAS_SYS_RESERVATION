import type { Config } from '@netlify/functions';

export default async () => new Response(JSON.stringify({ success: true, service: 'saas-hotel-platform' }), {
  headers: { 'content-type': 'application/json; charset=utf-8' },
});

export const config: Config = { path: '/api/test-health' };
