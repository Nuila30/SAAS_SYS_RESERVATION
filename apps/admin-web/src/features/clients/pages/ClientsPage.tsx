import { useMemo, useState } from 'react';
import type { ClientStatus, ClientsListQuery } from '@saas/contracts';
import { PageHeader } from '@/shared/components/layout/PageHeader';
import { ClientsTable } from '../components/ClientsTable';
import { useClients } from '../hooks/useClients';

const pageSize = 20;

export function ClientsPage() {
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState<ClientStatus | ''>('');
  const query = useMemo<ClientsListQuery>(() => ({ page, pageSize, search, ...(status ? { status } : {}) }), [page, search, status]);
  const clientsQuery = useClients(query);

  const updateSearch = (value: string) => { setSearch(value); setPage(1); };
  const updateStatus = (value: ClientStatus | '') => { setStatus(value); setPage(1); };

  return (
    <section className="page-content">
      <PageHeader
        title="Clientes"
        description="Hoteles registrados, suscripciones y consumo general."
        actions={<button className="button button-primary" type="button">Agregar cliente</button>}
      />

      <section className="panel">
        <div className="panel-toolbar">
          <input value={search} onChange={(event) => updateSearch(event.target.value)} placeholder="Buscar hotel, correo o ciudad" />
          <select value={status} onChange={(event) => updateStatus(event.target.value as ClientStatus | '')}>
            <option value="">Todos los estados</option><option value="active">Activos</option><option value="trial">En prueba</option>
            <option value="past_due">Pago pendiente</option><option value="suspended">Suspendidos</option><option value="cancelled">Cancelados</option>
          </select>
        </div>

        {clientsQuery.isPending && <div className="feedback">Cargando clientes…</div>}
        {clientsQuery.isError && <div className="feedback error">{clientsQuery.error.message}</div>}
        {clientsQuery.data && <ClientsTable clients={clientsQuery.data.data} />}

        {clientsQuery.data && (
          <footer className="pagination">
            <span>Página {clientsQuery.data.meta.page} de {Math.max(1, clientsQuery.data.meta.totalPages)} · {clientsQuery.data.meta.total} cliente(s)</span>
            <div>
              <button disabled={page <= 1} onClick={() => setPage((value) => value - 1)}>Anterior</button>
              <button disabled={page >= clientsQuery.data.meta.totalPages} onClick={() => setPage((value) => value + 1)}>Siguiente</button>
            </div>
          </footer>
        )}
      </section>
    </section>
  );
}
