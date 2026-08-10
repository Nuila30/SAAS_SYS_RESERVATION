# Convenciones HTTP

## Respuesta exitosa

```json
{
  "success": true,
  "data": {},
  "meta": {}
}
```

## Respuesta de error

```json
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "La solicitud contiene datos inválidos.",
    "details": {}
  }
}
```

## Reglas

- Códigos: `VALIDATION_ERROR`, `UNAUTHORIZED`, `FORBIDDEN`, `NOT_FOUND`, `CONFLICT`, `INTERNAL_ERROR`.
- Los IDs expuestos al navegador deben ser `public_id` UUID, no el ID interno secuencial.
- Listados: `page`, `pageSize`, `search`, `status`, `sort`.
- `pageSize` máximo: 100.
- Toda operación de escritura exige `Content-Type: application/json`.
- No devolver errores SQL ni trazas al navegador.
