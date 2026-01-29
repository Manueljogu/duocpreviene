import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { IonicModule, ToastController, AlertController } from '@ionic/angular';
import { ActivatedRoute, Router } from '@angular/router';

import { supabase } from '../../core/supabase.client';

type Criticidad = 'Alta' | 'Media' | 'Baja';
type EstadoHallazgo = 'Abierto' | 'En progreso' | 'Cerrado';
type EstadoInspeccion = 'abierta' | 'en_proceso' | 'cerrada';

interface Inspeccion {
  id: string;
  sede: string;
  area: string;
  fecha: string | null;
  estado: EstadoInspeccion;
  created_at: string;
}

interface Hallazgo {
  id: string;
  inspeccion_id: string;
  titulo: string;
  descripcion: string;
  categoria: string;
  criticidad: Criticidad;
  estado: EstadoHallazgo;
  responsable: string;
  fecha_compromiso: string | null;
  evidencia: string | null;
  created_at: string;
}

@Component({
  standalone: true,
  selector: 'app-inspeccion',
  templateUrl: './inspeccion.page.html',
  styleUrls: ['./inspeccion.page.scss'],
  imports: [IonicModule, CommonModule]
})
export class InspeccionPage implements OnInit {
  inspeccionId!: string;

  loading = true;
  inspeccion: Inspeccion | null = null;
  hallazgos: Hallazgo[] = [];

  constructor(
    private route: ActivatedRoute,
    private router: Router,
    private toast: ToastController,
    private alert: AlertController
  ) {}

  ngOnInit() {
    this.inspeccionId = String(this.route.snapshot.paramMap.get('id') || '');
    this.load();
  }

  ionViewWillEnter() {
    this.load();
  }

  private async present(message: string, color: 'success' | 'warning' | 'danger' | 'medium' = 'medium', duration = 1800) {
    (await this.toast.create({ message, duration, color, position: 'top' })).present();
  }

  private criticidadFromDb(v: any): Criticidad {
    const s = String(v ?? '').toLowerCase();
    if (s === 'alta') return 'Alta';
    if (s === 'baja') return 'Baja';
    return 'Media';
  }

  private estadoHallazgoFromDb(v: any): EstadoHallazgo {
    const s = String(v ?? '').toLowerCase();
    if (s === 'cerrado' || s === 'cerrada') return 'Cerrado';
    if (s === 'en_proceso' || s === 'en progreso') return 'En progreso';
    return 'Abierto';
  }

  chipColor(c: Criticidad): string {
    if (c === 'Alta') return 'danger';
    if (c === 'Media') return 'warning';
    return 'success';
  }

  isBase64Image(value?: string | null): boolean {
    if (!value) return false;
    return /^data:image\/(png|jpeg|jpg|webp);base64,/.test(value);
  }

  async load() {
    if (!this.inspeccionId) return;

    try {
      this.loading = true;

      // 1) Inspección
      const { data: insp, error: inspErr } = await supabase
        .from('inspecciones')
        .select('id, sede, area, fecha, estado, created_at')
        .eq('id', this.inspeccionId)
        .single();

      if (inspErr) throw inspErr;

      this.inspeccion = {
        id: String(insp.id),
        sede: insp.sede ?? '',
        area: insp.area ?? '',
        fecha: insp.fecha ?? null,
        estado: (insp.estado ?? 'abierta') as EstadoInspeccion,
        created_at: insp.created_at
      };

      // 2) Hallazgos
      const { data: hall, error: hallErr } = await supabase
        .from('hallazgos')
        .select('id, inspeccion_id, titulo, descripcion, categoria, criticidad, estado, responsable, fecha_compromiso, evidencia, created_at')
        .eq('inspeccion_id', this.inspeccionId)
        .order('created_at', { ascending: false });

      if (hallErr) throw hallErr;

      this.hallazgos = (hall ?? []).map((h: any) => ({
        id: String(h.id),
        inspeccion_id: String(h.inspeccion_id),
        titulo: h.titulo ?? '',
        descripcion: h.descripcion ?? '',
        categoria: h.categoria ?? '',
        criticidad: this.criticidadFromDb(h.criticidad),
        estado: this.estadoHallazgoFromDb(h.estado),
        responsable: h.responsable ?? '',
        fecha_compromiso: h.fecha_compromiso ?? null,
        evidencia: h.evidencia ?? null,
        created_at: h.created_at
      }));
    } catch (e: any) {
      await this.present('❌ Error cargando detalle: ' + (e?.message ?? 'desconocido'), 'danger', 2800);
      this.inspeccion = null;
      this.hallazgos = [];
    } finally {
      this.loading = false;
    }
  }

  back() {
    this.router.navigateByUrl('/historial');
  }

  async cerrarInspeccion() {
    if (!this.inspeccion) return;

    const a = await this.alert.create({
      header: 'Cerrar inspección',
      message: '¿Deseas marcar esta inspección como cerrada?',
      buttons: [
        { text: 'Cancelar', role: 'cancel' },
        {
          text: 'Cerrar',
          role: 'destructive',
          handler: async () => {
            try {
              const { error } = await supabase
                .from('inspecciones')
                .update({ estado: 'cerrada' })
                .eq('id', this.inspeccionId);

              if (error) throw error;

              await this.present('✅ Inspección cerrada', 'success', 1600);
              await this.load();
            } catch (e: any) {
              await this.present('❌ No se pudo cerrar: ' + (e?.message ?? 'desconocido'), 'danger', 2600);
            }
          }
        }
      ]
    });

    await a.present();
  }
}
