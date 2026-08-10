# Arquitectura

## Principios

1. **Monorepo modular:** una sola instalación, pero límites claros entre frontend, backend, contratos y base de datos.
2. **Organización por función de negocio:** `clients`, `plans`, `subscriptions`, `auth`; no carpetas gigantes de componentes mezclados.
3. **Backend por capas:** `handler → service → repository`.
4. **Contratos compartidos:** el frontend y el backend validan exactamente la misma forma de datos con Zod.
5. **Estado remoto separado del estado visual:** TanStack Query administra datos del servidor; React administra formularios, filtros y apertura de paneles.
6. **Paginación y filtros en el servidor:** nunca descargar todos los hoteles para filtrarlos en el navegador.
7. **Migraciones inmutables:** una migración ejecutada no se edita; se agrega otra.
8. **Seguridad por alcance:** roles de plataforma separados de roles de cada hotel.
9. **Multi-hotel explícito:** toda tabla operativa incluye `hotel_id`, con validación en el backend y RLS cuando corresponda.
10. **Auditoría:** crear, editar, suspender, cambiar plan y acceder en modo soporte deben registrarse.

## Dependencias permitidas

```text
app ────────────────┐
features ───────────┼──> shared
features ───────────┼──> @saas/contracts
netlify/functions ──┘
```

- `shared` no importa desde `features`.
- Un módulo no debe acceder directamente a archivos internos de otro módulo.
- Los componentes no ejecutan SQL ni construyen URLs manualmente.
- Los handlers no contienen consultas SQL.

## Backend

```text
admin-clients-list.ts
  ↓ valida HTTP y permisos
clients.service.ts
  ↓ aplica reglas del negocio
clients.repository.ts
  ↓ ejecuta SQL parametrizado
Neon PostgreSQL
```

## Crecimiento previsto

```text
features/
├── auth/
├── dashboard/
├── clients/
├── plans/
├── subscriptions/
├── billing/
├── support/
├── audit/
└── reports/
```

Cada módulo puede incorporar `api`, `components`, `hooks`, `pages`, `schemas`, `types` y `tests` sin modificar la organización general.
