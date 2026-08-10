export function LoadingScreen({ label = 'Cargando…' }: { label?: string }) {
  return (
    <main className="centered-screen" role="status" aria-live="polite">
      <span className="spinner" aria-hidden="true" />
      <p>{label}</p>
    </main>
  );
}
