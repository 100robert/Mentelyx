import { eq, sql } from 'drizzle-orm';
import { TipoCuenta, type CondicionEdad, type NivelEducativo } from '@mentelyx/contratos';
import type { BdDrizzle } from '../../../shared/bd/conexion';
import type { CuentasRepositorio, DatosCuenta } from '../dominio/autenticacion.port';
import { userAcademicProfiles, users } from './schema';

/** Tipo de cuenta y datos mínimos para M4/M5 (ADR-099). Nunca expone contraseñas, sesiones ni tokens. */
export class PostgresCuentas implements CuentasRepositorio {
  constructor(private readonly db: BdDrizzle) {}

  async datos(usuarioId: string): Promise<DatosCuenta | null> {
    const [f] = await this.db
      .select({ nombre: users.name, correo: users.email, correoVerificado: users.emailVerified, tipo: users.accountType, nivel: userAcademicProfiles.educationLevel, edad: userAcademicProfiles.ageCondition })
      .from(users)
      .leftJoin(userAcademicProfiles, eq(userAcademicProfiles.userId, users.id))
      .where(eq(users.id, usuarioId))
      .limit(1);
    if (!f) return null;
    return { usuarioId, nombre: f.nombre, correo: f.correo, correoVerificado: f.correoVerificado, tipoCuenta: TipoCuenta.parse(f.tipo), nivelEducativo: (f.nivel as NivelEducativo | null) ?? null, condicionEdad: (f.edad as CondicionEdad | null) ?? null };
  }

  async convertirEnDocente(usuarioId: string, ahora: Date) {
    await this.db.transaction(async (tx) => {
      await tx
        .update(users)
        .set({ accountType: 'DOCENTE', authzVersion: sql`${users.authzVersion} + 1`, updatedAt: ahora })
        .where(eq(users.id, usuarioId));
      // Una cuenta docente declara la mayoría de edad; no tiene nivel educativo de estudiante.
      const valores = { educationLevel: null, ageCondition: 'ADULTO', verificationSource: 'DECLARACION', verifiedAt: null, updatedAt: ahora };
      await tx
        .insert(userAcademicProfiles)
        .values({ userId: usuarioId, ...valores, createdAt: ahora })
        .onConflictDoUpdate({ target: userAcademicProfiles.userId, set: valores });
    });
  }
}
