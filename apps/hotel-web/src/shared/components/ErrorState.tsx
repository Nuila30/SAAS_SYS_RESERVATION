export function ErrorState({ title = 'No se pudo cargar', message }: { title?: string; message: string }) {
  return (
    <section className="error-state" role="alert">
      <strong>{title}</strong>
      <p>{message}</p>
    </section>
  );
}
