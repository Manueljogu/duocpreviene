import { Component, OnInit } from '@angular/core';
import { IonicModule, AlertController, ToastController } from '@ionic/angular';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';

import { supabase } from '../../core/supabase.client';

type Criticidad = 'Alta' | 'Media' | 'Baja';
type Estado = 'Abierto' | 'En progreso' | 'Cerrado';

interface Row {
  fechaHallazgo: string;

  // ✅ NUEVO
  inspector: string;

  desc: string;
  accion: string;
  tipoRiesgo?: string;
  criticidad: Criticidad;

  responsable: string;
  fechaComp: string;
  estado?: Estado;
  evidencia?: string;

  __hallazgoId: string;
  __inspeccionId: string;
}

@Component({
  standalone: true,
  selector: 'app-historial',
  templateUrl: './historial.page.html',
  styleUrls: ['./historial.page.scss'],
  imports: [IonicModule, CommonModule, FormsModule],
})
export class HistorialPage implements OnInit {
  q = '';

  // ✅ NUEVO: filtro criticidad
  criticidadFiltro: 'Todas' | Criticidad = 'Todas';

  rows: Row[] = [];
  filtrados: Row[] = [];

  nombre: string = 'Usuario';

  constructor(
    private alert: AlertController,
    private toast: ToastController,
    private router: Router
  ) {}

  ngOnInit(): void {
    this.setNombreActual();
    this.loadFromSupabase();
  }

  ionViewWillEnter() {
    this.setNombreActual();
    this.loadFromSupabase();
  }

  private setNombreActual() {
    const displayName =
      (localStorage.getItem('displayName') ||
        localStorage.getItem('nombre') ||
        'Usuario').trim();
    this.nombre = displayName || 'Usuario';
  }

  goInicio() { this.router.navigateByUrl('/inicio'); }
  goToUsuario() { this.router.navigateByUrl('/perfil'); }
  goToNuevaInspeccion() { this.router.navigateByUrl('/nuevainspeccion'); }
  goToHistorial() { this.router.navigateByUrl('/historial'); }

  verInspeccion(i: number) {
    const row = this.filtrados[i];
    this.router.navigateByUrl(`/inspeccion/${row.__inspeccionId}`);
  }

  async cerrarSesion() {
    await supabase.auth.signOut();
    this.router.navigateByUrl('/login', { replaceUrl: true });
  }

  private toISODate(v?: string): string {
    if (!v) return '';
    return String(v).slice(0, 10);
  }

  private criticidadFromDb(v: any): Criticidad {
    const s = String(v ?? '').toLowerCase();
    if (s === 'alta') return 'Alta';
    if (s === 'baja') return 'Baja';
    return 'Media';
  }

  private estadoFromDb(v: any): Estado {
    const s = String(v ?? '').toLowerCase();
    if (s === 'cerrado' || s === 'cerrada') return 'Cerrado';
    if (s === 'en_proceso' || s === 'en progreso' || s === 'proceso') return 'En progreso';
    return 'Abierto';
  }

  private estadoToDb(v: Estado): 'abierto' | 'en_proceso' | 'cerrado' {
    if (v === 'Cerrado') return 'cerrado';
    if (v === 'En progreso') return 'en_proceso';
    return 'abierto';
  }

  private async presentToast(
    message: string,
    color: 'success' | 'warning' | 'danger' | 'medium' = 'medium',
    duration = 2000
  ) {
    const t = await this.toast.create({ message, duration, color, position: 'top' });
    await t.present();
  }

  chipColor(c: Criticidad): string {
    if (c === 'Alta') return 'danger';
    if (c === 'Media') return 'warning';
    return 'success';
  }

  isBase64Image(value?: string): boolean {
    if (!value) return false;
    return /^data:image\/(png|jpeg|jpg|webp);base64,/.test(value);
  }

  private async loadFromSupabase() {
    try {
      const { data: sessionData, error: sessionErr } = await supabase.auth.getSession();
      if (sessionErr) throw sessionErr;
      if (!sessionData.session) {
        await this.presentToast('Sesión expirada. Inicia sesión nuevamente.', 'warning', 2200);
        this.router.navigateByUrl('/login', { replaceUrl: true });
        return;
      }

      // ✅ Traemos inspector directamente desde inspecciones
      const { data: insp, error: inspErr } = await supabase
        .from('inspecciones')
        .select('id, fecha, created_at, inspector')
        .order('created_at', { ascending: false });

      if (inspErr) throw inspErr;

      const fechaPorInspeccion = new Map<string, string>();
      const inspectorPorInspeccion = new Map<string, string>();

      (insp ?? []).forEach((i: any) => {
        const id = String(i.id);
        const fecha = this.toISODate(i.fecha) || this.toISODate(i.created_at);
        fechaPorInspeccion.set(id, fecha);

        const inspector = String(i.inspector ?? '').trim();
        inspectorPorInspeccion.set(id, inspector || 'No asignado');
      });

      const { data: hall, error: hallErr } = await supabase
        .from('hallazgos')
        .select('id, inspeccion_id, titulo, descripcion, categoria, criticidad, estado, responsable, fecha_compromiso, evidencia, created_at')
        .order('created_at', { ascending: false });

      if (hallErr) throw hallErr;

      this.rows = (hall ?? []).map((h: any) => {
        const inspeccionId = String(h.inspeccion_id);
        const fecha = fechaPorInspeccion.get(inspeccionId) || this.toISODate(h.created_at);
        const inspector = inspectorPorInspeccion.get(inspeccionId) || 'No asignado';

        return {
          fechaHallazgo: fecha || '',
          inspector,

          desc: h.titulo ?? '',
          accion: h.descripcion ?? '',
          tipoRiesgo: h.categoria ?? '',
          criticidad: this.criticidadFromDb(h.criticidad),

          responsable: h.responsable ?? '',
          fechaComp: h.fecha_compromiso ? String(h.fecha_compromiso) : '',
          estado: this.estadoFromDb(h.estado),
          evidencia: h.evidencia ?? '',

          __hallazgoId: String(h.id),
          __inspeccionId: inspeccionId,
        };
      });

      this.filter();
    } catch (e: any) {
      await this.presentToast('❌ Error cargando historial: ' + (e?.message ?? 'desconocido'), 'danger', 3500);
      this.rows = [];
      this.filtrados = [];
    }
  }

  filter() {
    const t = (this.q || '').toLowerCase().trim();

    this.filtrados = this.rows.filter(r => {
      const pasaCriticidad =
        this.criticidadFiltro === 'Todas' ? true : r.criticidad === this.criticidadFiltro;

      if (!pasaCriticidad) return false;
      if (!t) return true;

      return (
        (r.fechaHallazgo || '').toLowerCase().includes(t) ||
        (r.inspector || '').toLowerCase().includes(t) ||
        (r.desc || '').toLowerCase().includes(t) ||
        (r.accion || '').toLowerCase().includes(t) ||
        (r.tipoRiesgo || '').toLowerCase().includes(t) ||
        (r.responsable || '').toLowerCase().includes(t) ||
        (r.estado || '').toLowerCase().includes(t) ||
        (r.fechaComp || '').toLowerCase().includes(t)
      );
    });
  }

  moveUp(i: number) {
    if (i <= 0) return;
    const item = this.filtrados[i];
    const prev = this.filtrados[i - 1];
    const bi = this.rows.indexOf(item);
    const bp = this.rows.indexOf(prev);
    if (bi < 0 || bp < 0) return;
    [this.rows[bp], this.rows[bi]] = [this.rows[bi], this.rows[bp]];
    this.filter();
  }

  moveDown(i: number) {
    if (i >= this.filtrados.length - 1) return;
    const item = this.filtrados[i];
    const next = this.filtrados[i + 1];
    const bi = this.rows.indexOf(item);
    const bn = this.rows.indexOf(next);
    if (bi < 0 || bn < 0) return;
    [this.rows[bn], this.rows[bi]] = [this.rows[bi], this.rows[bn]];
    this.filter();
  }

  async editarEstado(i: number) {
    const row = this.filtrados[i];

    const alert = await this.alert.create({
      header: 'Editar estado',
      inputs: [
        { label: 'Abierto', type: 'radio', value: 'Abierto', checked: row.estado === 'Abierto' },
        { label: 'En progreso', type: 'radio', value: 'En progreso', checked: row.estado === 'En progreso' },
        { label: 'Cerrado', type: 'radio', value: 'Cerrado', checked: row.estado === 'Cerrado' },
      ],
      buttons: [
        { text: 'Cancelar', role: 'cancel' },
        {
          text: 'Guardar',
          handler: async (value: Estado) => {
            try {
              const { error } = await supabase
                .from('hallazgos')
                .update({ estado: this.estadoToDb(value) })
                .eq('id', row.__hallazgoId);

              if (error) throw error;

              row.estado = value;
              this.filter();
              await this.presentToast('Estado actualizado.', 'success', 1400);
            } catch (e: any) {
              await this.presentToast('❌ No se pudo actualizar: ' + (e?.message ?? 'desconocido'), 'danger', 2600);
            }
          },
        },
      ],
    });

    await alert.present();
  }

  async remove(i: number) {
    const row = this.filtrados[i];

    const alert = await this.alert.create({
      header: 'Eliminar hallazgo',
      message: '¿Deseas eliminar este hallazgo del historial?',
      buttons: [
        { text: 'Cancelar', role: 'cancel' },
        {
          text: 'Eliminar',
          role: 'destructive',
          handler: async () => {
            try {
              const { error } = await supabase
                .from('hallazgos')
                .delete()
                .eq('id', row.__hallazgoId);

              if (error) throw error;

              this.rows = this.rows.filter(r => r.__hallazgoId !== row.__hallazgoId);
              this.filter();
              await this.presentToast('Hallazgo eliminado.', 'success', 1400);
            } catch (e: any) {
              await this.presentToast('❌ No se pudo eliminar: ' + (e?.message ?? 'desconocido'), 'danger', 2600);
            }
          },
        },
      ],
    });

    await alert.present();
  }

  onExportXLSX() {
    const headers = [
      'N°', 'Fecha', 'Inspector', 'Descripción', 'Acción', 'Tipo de riesgo',
      'Criticidad', 'Responsable', 'Compromiso', 'Estado', 'Evidencia'
    ];

    const lines = this.filtrados.map((r, i) => ([
      (i + 1).toString(),
      r.fechaHallazgo || '',
      r.inspector || '',
      r.desc || '',
      r.accion || '',
      r.tipoRiesgo || '',
      r.criticidad || '',
      r.responsable || '',
      r.fechaComp || '',
      r.estado || '',
      r.evidencia ? 'Sí' : ''
    ]));

    const csv = [headers, ...lines]
      .map(row => row.map(v => this.csvEscape(v)).join(';'))
      .join('\n');

    const bom = '\uFEFF';
    const blob = new Blob([bom + csv], { type: 'text/csv;charset=utf-8;' });

    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const fecha = new Date().toISOString().slice(0, 10);
    a.href = url;
    a.download = `cphs_historial_${fecha}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  private csvEscape(val: any): string {
    const s = (val ?? '').toString().replace(/"/g, '""');
    return /[";\n]/.test(s) ? `"${s}"` : s;
  }
}
