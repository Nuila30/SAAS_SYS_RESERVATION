import { Link, useParams } from 'react-router';
import { PageHeader } from '@/shared/components/layout/PageHeader';

export function ClientDetailsPage() {
  const { clientId } = useParams();
  return (
    <section className="page-content">
      <PageHeader title="Detalle del cliente" description={`Identificador público: ${clientId ?? 'no disponible'}`} />
      <div className="placeholder-card">
        <strong>Módulo independiente</strong>
        <p>Esta ruta tendrá su propia consulta, permisos y acciones. No depende de haber visitado antes la lista.</p>
        <Link to="/clients">Volver a clientes</Link>
      </div>
    </section>
  );
}
