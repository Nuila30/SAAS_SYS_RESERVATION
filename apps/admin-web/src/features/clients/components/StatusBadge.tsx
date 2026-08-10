import type { ClientStatus } from '@saas/contracts';

const labels: Record<ClientStatus, string> = {
  trial: 'Prueba', active: 'Activo', past_due: 'Pago pendiente',
  suspended: 'Suspendido', cancelled: 'Cancelado', expired: 'Vencido',
};

export function StatusBadge({ status }: { status: ClientStatus | null }) {
  if (!status) return <span className="badge">Sin suscripción</span>;
  return <span className={`badge badge-${status}`}>{labels[status]}</span>;
}
