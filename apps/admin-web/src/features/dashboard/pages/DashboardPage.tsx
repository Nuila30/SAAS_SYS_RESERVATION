import { PageHeader } from '@/shared/components/layout/PageHeader';

export function DashboardPage() {
  return (
    <section className="page-content">
      <PageHeader title="Resumen" description="Vista general de la plataforma y sus clientes." />
      <div className="placeholder-card">
        <strong>Base preparada</strong>
        <p>Los indicadores se implementarán sobre endpoints agregados, no calculando toda la información en el navegador.</p>
      </div>
    </section>
  );
}
