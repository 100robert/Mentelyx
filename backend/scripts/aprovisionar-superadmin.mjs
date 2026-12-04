#!/usr/bin/env node
// Aprovisionamiento interno del superadministrador (ADR-099, nota 5). El registro público nunca crea SUPERADMIN.
// Convierte una cuenta YA REGISTRADA (correo) en SUPERADMIN e incrementa `authz_version`. No crea cuentas, no cambia
// contraseñas y no activa el segundo factor: la persona lo activa en Configuración, y sin él la API niega la
// administración (403 MFA_REQUERIDA).
//
// Uso: DATABASE_URL=<url> node scripts/aprovisionar-superadmin.mjs <correo> --confirmar
// Solo localhost salvo APROVISIONAR_PERMITIR_REMOTO=1 (decisión expresa del propietario para cada base remota).
// No imprime la URL de la base ni otros datos de la cuenta.
import pg from 'pg';

const [correo] = process.argv.slice(2).filter((a) => !a.startsWith('--'));
if (!correo || !/^[^\s@]+@[^\s@]+$/.test(correo) || !process.argv.includes('--confirmar')) {
  console.error('Uso: DATABASE_URL=<url> node scripts/aprovisionar-superadmin.mjs <correo> --confirmar');
  process.exit(1);
}
const url = new URL(process.env.DATABASE_URL ?? 'postgres://mentelyx:mentelyx_local@127.0.0.1:55432/mentelyx');
if (!['127.0.0.1', 'localhost', '::1'].includes(url.hostname) && process.env.APROVISIONAR_PERMITIR_REMOTO !== '1') {
  console.error('Base remota: requiere APROVISIONAR_PERMITIR_REMOTO=1 (autorización expresa del propietario).');
  process.exit(1);
}
const cliente = new pg.Client({ connectionString: url.toString() });
await cliente.connect();
try {
  const r = await cliente.query(
    `update m1_users.users set account_type = 'SUPERADMIN', authz_version = authz_version + 1, updated_at = now()
      where lower(email) = lower($1) returning two_factor_enabled`,
    [correo],
  );
  if (r.rowCount !== 1) {
    console.error('No existe una cuenta con ese correo. Regístrala primero desde la aplicación.');
    process.exitCode = 1;
  } else {
    console.log(`Cuenta convertida en SUPERADMIN. Segundo factor ${r.rows[0].two_factor_enabled ? 'activo' : 'PENDIENTE: actívalo en Configuración antes de administrar'}.`);
  }
} finally {
  await cliente.end();
}
