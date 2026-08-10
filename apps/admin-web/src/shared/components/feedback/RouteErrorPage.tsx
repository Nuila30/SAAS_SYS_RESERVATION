import { isRouteErrorResponse, useRouteError } from 'react-router';

export function RouteErrorPage() {
  const error = useRouteError();
  const message = isRouteErrorResponse(error)
    ? `${error.status}: ${error.statusText}`
    : error instanceof Error ? error.message : 'Ocurrió un error inesperado.';

  return (
    <main className="centered-state">
      <h1>No se pudo mostrar la página</h1>
      <p>{message}</p>
      <a href="/dashboard">Volver al panel</a>
    </main>
  );
}
