import { eq, sql } from 'drizzle-orm';
import type { CondicionEdad, DatosPerfilAcademico, NivelEducativo, PerfilAcademico } from '@mentelyx/contratos';
import type { BdDrizzle } from '../../../shared/bd/conexion';
import type { PerfilAcademicoRepositorio } from '../dominio/autenticacion.port';
import { userAcademicProfiles, users } from './schema';

type Fila = typeof userAcademicProfiles.$inferSelect;
const aPerfil = (f: Fila): PerfilAcademico => ({
  nivelEducativo: f.educationLevel as NivelEducativo,
  condicionEdad: f.ageCondition as CondicionEdad,
  verificada: f.verifiedAt !== null,
  fuente: f.verificationSource as PerfilAcademico['fuente'],
  actualizadoEn: f.updatedAt.toISOString(),
});

/**
 * Perfil académico en PostgreSQL (RF-100, ADR-095). La condición es una declaración: al guardarla se vuelve a
 * DECLARACION sin verificación. Si cambia respecto de la anterior, `authz_version` sube en la misma transacción para
 * que cualquier decisión de autorización cacheada con la condición vieja quede invalidada (seguridad, 8.1).
 */
export class PostgresPerfilAcademico implements PerfilAcademicoRepositorio {
  constructor(private readonly db: BdDrizzle) {}

  async obtener(usuarioId: string) {
    const [f] = await this.db.select().from(userAcademicProfiles).where(eq(userAcademicProfiles.userId, usuarioId)).limit(1);
    // Sin nivel (cuenta docente) no hay perfil de estudiante que mostrar.
    return f && f.educationLevel ? aPerfil(f) : null;
  }

  /** Condición de edad de cualquier cuenta (también docente, sin nivel). */
  async condicionEdad(usuarioId: string): Promise<{ nivelEducativo: NivelEducativo | null; condicionEdad: CondicionEdad } | null> {
    const [f] = await this.db.select({ nivel: userAcademicProfiles.educationLevel, edad: userAcademicProfiles.ageCondition }).from(userAcademicProfiles).where(eq(userAcademicProfiles.userId, usuarioId)).limit(1);
    return f ? { nivelEducativo: (f.nivel as NivelEducativo | null) ?? null, condicionEdad: f.edad as CondicionEdad } : null;
  }

  async guardar(usuarioId: string, datos: DatosPerfilAcademico, ahora: Date) {
    return this.db.transaction(async (tx) => {
      const [previo] = await tx
        .select({ ageCondition: userAcademicProfiles.ageCondition })
        .from(userAcademicProfiles)
        .where(eq(userAcademicProfiles.userId, usuarioId))
        .for('update')
        .limit(1);
      const valores = { educationLevel: datos.nivelEducativo, ageCondition: datos.condicionEdad, verificationSource: 'DECLARACION', verifiedAt: null, updatedAt: ahora };
      const [f] = await tx
        .insert(userAcademicProfiles)
        .values({ userId: usuarioId, ...valores, createdAt: ahora })
        .onConflictDoUpdate({ target: userAcademicProfiles.userId, set: valores })
        .returning();
      if (previo && previo.ageCondition !== datos.condicionEdad) {
        await tx
          .update(users)
          .set({ authzVersion: sql`${users.authzVersion} + 1`, updatedAt: ahora })
          .where(eq(users.id, usuarioId));
      }
      return aPerfil(f!);
    });
  }
}
