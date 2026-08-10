import { useEffect, useState, type FormEvent } from 'react';
import { useMutation } from '@tanstack/react-query';
import { Navigate, useLocation, useNavigate } from 'react-router';
import type { LoginResponse } from '@saas/contracts';
import { useAuth } from '@/app/providers/AuthProvider';
import { login } from '../api/auth.api';

interface LocationState { from?: string }

export function LoginPage() {
  const { session, refreshSession } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const destination = (location.state as LocationState | null)?.from ?? '/calendar';
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [hotelOptions, setHotelOptions] = useState<Extract<LoginResponse, { success: false }>['hotels']>([]);

  const loginMutation = useMutation({
    mutationFn: login,
    onSuccess: async (result) => {
      if (!result.success) {
        setHotelOptions(result.hotels);
        return;
      }
      await refreshSession();
      navigate(destination, { replace: true });
    },
  });

  useEffect(() => {
    if (identifier || password) setHotelOptions([]);
  }, [identifier, password]);

  if (session) return <Navigate to="/calendar" replace />;

  const submit = (event: FormEvent) => {
    event.preventDefault();
    loginMutation.mutate({ identifier: identifier.trim(), password });
  };

  const selectHotel = (hotelPublicId: string) => {
    loginMutation.mutate({ identifier: identifier.trim(), password, hotelPublicId });
  };

  return (
    <main className="login-page">
      <section className="login-visual" aria-hidden="true">
        <div className="login-visual__overlay">
          <span>Gestión hotelera</span>
          <h1>Reservas claras, operación ordenada.</h1>
          <p>Accede únicamente al hotel y a las sucursales asignadas a tu usuario.</p>
        </div>
      </section>

      <section className="login-panel">
        <div className="login-card">
          <div className="login-brand"><span>SH</span><strong>SaaS Hotelero</strong></div>
          <h2>Iniciar sesión</h2>
          <p className="muted">Ingresa tu usuario o correo. La sesión se protege mediante una cookie HttpOnly.</p>

          <form onSubmit={submit} className="stack-form">
            <label>
              Usuario o correo
              <input
                autoComplete="username"
                value={identifier}
                onChange={(event) => setIdentifier(event.target.value)}
                required
              />
            </label>

            <label>
              Contraseña
              <span className="password-field">
                <input
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  required
                />
                <button type="button" onClick={() => setShowPassword((value) => !value)}>
                  {showPassword ? 'Ocultar' : 'Mostrar'}
                </button>
              </span>
            </label>

            {loginMutation.isError && (
              <div className="form-error" role="alert">{loginMutation.error.message}</div>
            )}

            <button className="button button-primary" disabled={loginMutation.isPending}>
              {loginMutation.isPending ? 'Validando…' : 'Entrar'}
            </button>
          </form>

          {hotelOptions.length > 0 && (
            <div className="hotel-selection">
              <strong>Selecciona el hotel</strong>
              <p>Tu usuario pertenece a más de una cuenta.</p>
              <div>
                {hotelOptions.map((hotel) => (
                  <button key={hotel.publicId} type="button" onClick={() => selectHotel(hotel.publicId)}>
                    <span>{hotel.name}</span>
                    <small>{hotel.roles.join(', ')}</small>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </section>
    </main>
  );
}
