import type { ClientSummary } from '@saas/contracts';
import { Link } from 'react-router';
import { StatusBadge } from './StatusBadge';

export function ClientsTable({ clients }: { clients: ClientSummary[] }) {
  if (clients.length === 0) return <div className="empty-state">No se encontraron clientes.</div>;
  return (
    <div className="table-wrapper">
      <table>
        <thead><tr><th>Hotel</th><th>Plan</th><th>Estado</th><th>Habitaciones</th><th>Usuarios</th><th></th></tr></thead>
        <tbody>
          {clients.map((client) => (
            <tr key={client.publicId}>
              <td><strong>{client.name}</strong><small>{client.city ?? client.countryCode}</small></td>
              <td>{client.plan?.name ?? 'Sin plan'}</td>
              <td><StatusBadge status={client.subscriptionStatus} /></td>
              <td>{client.roomsCount}</td>
              <td>{client.usersCount}</td>
              <td><Link className="text-link" to={`/clients/${client.publicId}`}>Ver detalle</Link></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
