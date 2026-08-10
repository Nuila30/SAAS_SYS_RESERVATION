import { describe, expect, it } from 'vitest';
import { getMockClients } from './clients.mocks';

describe('getMockClients', () => {
  it('filtra y pagina los clientes', async () => {
    const result = await getMockClients({ page: 1, pageSize: 20, search: 'Apaneca' });
    expect(result.success).toBe(true);
    expect(result.data).toHaveLength(1);
    expect(result.data[0]?.name).toBe('Montaña Verde');
  });
});
