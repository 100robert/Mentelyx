import type { DocumentosPort } from '../dominio/puertos';

/**
 * Documentos de habilitación en el bucket R2 privado (`ARCHIVOS`), bajo el prefijo `privado/habilitacion/`. El bucket
 * no tiene dominio público: solo el Worker los lee, y solo para el superadministrador con MFA.
 */
export class R2Documentos implements DocumentosPort {
  constructor(private readonly bucket: R2Bucket) {}

  async guardar(clave: string, bytes: Uint8Array, tipoContenido: string) {
    await this.bucket.put(clave, bytes, { httpMetadata: { contentType: tipoContenido } });
  }

  async leer(clave: string) {
    const o = await this.bucket.get(clave);
    return o ? { cuerpo: o.body, tipoContenido: o.httpMetadata?.contentType ?? 'application/octet-stream' } : null;
  }

  async eliminar(clave: string) {
    await this.bucket.delete(clave);
  }
}

/** En memoria, para pruebas de integración en Node.js (sin R2). No se usa en el Worker. */
export class MemoriaDocumentos implements DocumentosPort {
  readonly objetos = new Map<string, { bytes: Uint8Array; tipoContenido: string }>();

  async guardar(clave: string, bytes: Uint8Array, tipoContenido: string) {
    this.objetos.set(clave, { bytes, tipoContenido });
  }

  async leer(clave: string) {
    const o = this.objetos.get(clave);
    return o ? { cuerpo: o.bytes, tipoContenido: o.tipoContenido } : null;
  }

  async eliminar(clave: string) {
    this.objetos.delete(clave);
  }
}
