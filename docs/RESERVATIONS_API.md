# API de reservas

Todas las solicitudes usan la cookie HttpOnly `saas_session`.

## Login

`POST /api/login`

```json
{
  "identifier": "recepcion.hotel",
  "password": "contraseña",
  "scope": "hotel",
  "hotelPublicId": "opcional-cuando-el-usuario-pertenece-a-varios-hoteles"
}
```

## Listar reservas

`GET /api/getReservations?from=2026-08-01&to=2026-09-01&page=1&pageSize=100`

## Crear reserva

`POST /api/saveReservation`

```json
{
  "branchPublicId": "uuid",
  "roomPublicId": "uuid",
  "ratePlanPublicId": "uuid",
  "rate": 99,
  "check_in": "2026-08-15",
  "check_out": "2026-08-17",
  "adults": 2,
  "children": 0,
  "guest": {
    "firstName": "María",
    "lastName": "López",
    "phone": "+50370000000",
    "email": "maria@example.com"
  },
  "notes": "Llegará por la tarde"
}
```

## Actualizar una habitación de una reserva

`PATCH /api/updateReservation`

```json
{
  "reservationPublicId": "uuid-reserva",
  "reservationRoomPublicId": "uuid-asignacion-habitacion",
  "roomPublicId": "uuid-habitacion",
  "check_in": "2026-08-15",
  "check_out": "2026-08-18",
  "rate": 105,
  "adults": 2,
  "children": 0,
  "status": "confirmed"
}
```

## Cancelar reserva

`DELETE /api/deleteReservation`

```json
{
  "reservationPublicId": "uuid-reserva",
  "reason": "Solicitud del huésped"
}
```

## Crons protegidos

Enviar `Authorization: Bearer <CRON_SECRET>`:

- `POST /api/cronBlockReservations`
- `POST /api/cronUnblockReservations`
