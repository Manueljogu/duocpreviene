import { Injectable } from '@angular/core';
import { supabase } from './supabase.client';

export type InspeccionInsert = {
  sede: string;
  area?: string | null;
  fecha?: string; // 'YYYY-MM-DD' (opcional)
  estado?: 'abierta' | 'en_proceso' | 'cerrada';

  // ✅ NUEVO
  inspector?: string | null;
};

@Injectable({ providedIn: 'root' })
export class InspeccionesService {

  async crearInspeccion(payload: InspeccionInsert) {
    const { data: userData, error: userErr } = await supabase.auth.getUser();
    if (userErr) throw userErr;
    if (!userData.user) throw new Error('No hay usuario autenticado');

    const created_by = userData.user.id;

    const { data, error } = await supabase
      .from('inspecciones')
      .insert([{
        created_by,
        sede: payload.sede,
        area: payload.area ?? null,
        fecha: payload.fecha ?? undefined,
        estado: payload.estado ?? 'abierta',

        // ✅ NUEVO
        inspector: (payload.inspector ?? null)
      }])
      .select('*')
      .single();

    if (error) throw error;
    return data;
  }

  async listarMisInspecciones() {
    const { data, error } = await supabase
      .from('inspecciones')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) throw error;
    return data ?? [];
  }

  async cambiarEstado(inspeccionId: string, estado: 'abierta' | 'en_proceso' | 'cerrada') {
    const { data, error } = await supabase
      .from('inspecciones')
      .update({ estado })
      .eq('id', inspeccionId)
      .select('*')
      .single();

    if (error) throw error;
    return data;
  }

  async eliminarInspeccion(inspeccionId: string) {
    const { error } = await supabase
      .from('inspecciones')
      .delete()
      .eq('id', inspeccionId);

    if (error) throw error;
    return true;
  }
}
