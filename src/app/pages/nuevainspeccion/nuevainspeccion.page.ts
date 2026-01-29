import { Component, OnInit } from '@angular/core';
import { IonicModule, ToastController, AlertController } from '@ionic/angular';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormBuilder, FormGroup, Validators } from '@angular/forms';
import { Router } from '@angular/router';

import { InspeccionesService } from '../../core/inspecciones.service';
import { supabase } from '../../core/supabase.client';

type Criticidad = 'Alta' | 'Media' | 'Baja';
type Estado = 'Abierto' | 'En progreso' | 'Cerrado';
type TipoRiesgo = 'Físico' | 'Químico' | 'Biológico' | 'Ergonómico' | 'Mecánico' | 'Psicosocial';

interface Hallazgo {
  desc: string;
  accion: string;
  criticidad: Criticidad;
  tipoRiesgo: TipoRiesgo;
  responsable: string;
  fechaComp: string;        // ISO yyyy-mm-dd
  evidencia?: string;       // URL o dataURL de imagen
  estado?: Estado;
}

interface StoredInspection {
  meta: any;
  hallazgos: Hallazgo[];
  savedAt: string;
}

@Component({
  standalone: true,
  selector: 'app-nuevainspeccion',
  templateUrl: './nuevainspeccion.page.html',
  styleUrls: ['./nuevainspeccion.page.scss'],
  imports: [IonicModule, CommonModule, ReactiveFormsModule],
})
export class NuevainspeccionPage implements OnInit {
  metaForm!: FormGroup;
  hForm!: FormGroup;

  sedes: string[] = [
    'Alameda', 'Padre Alonso Ovalle', 'Antonio Varas', 'Maipú', 'Melipilla', 'Plaza Norte', 'Plaza Oeste',
    'Plaza Vespucio', 'Puente Alto', 'San Bernardo', 'San Carlos de Apoquindo','San Joaquín', 'Valparaiso',
    'Viña del Mar', 'Campus Arauco', 'Campus Nacimiento','San Andrés de Concepción'
  ];

  tiposRiesgo: TipoRiesgo[] = [
    'Físico',
    'Químico',
    'Biológico',
    'Ergonómico',
    'Mecánico',
    'Psicosocial'
  ];

  hallazgos: Hallazgo[] = [];

  private sessionKey: string | null = null;
  private saving = false;

  nombre: string = 'Usuario';

  constructor(
    private fb: FormBuilder,
    private toast: ToastController,
    private alert: AlertController,
    private router: Router,
    private inspeccionesService: InspeccionesService
  ) {}

  ngOnInit(): void {
    this.metaForm = this.fb.group({
      fecha: [this.hoyISO(), Validators.required],
      hora: [this.horaActual(), []],
      tipo: [null, []],
      sede: [null, Validators.required],
      area: [null, Validators.required],
      inspector: [null, Validators.required],
      acompanante: [null, []],
    });

    this.hForm = this.fb.group({
      desc: [null, Validators.required],
      accion: [null, Validators.required],
      criticidad: [null, Validators.required],
      tipoRiesgo: [null, Validators.required],
      responsable: [null, Validators.required],
      fechaComp: [null, Validators.required],
      evidencia: [null, []],
      estado: [null, []],
    });

    const displayName =
      (localStorage.getItem('displayName') ||
        localStorage.getItem('nombre') ||
        'Usuario').trim();

    this.nombre = displayName || 'Usuario';
  }

  private hoyISO(): string {
    const d = new Date();
    const m = (d.getMonth() + 1).toString().padStart(2, '0');
    const day = d.getDate().toString().padStart(2, '0');
    return `${d.getFullYear()}-${m}-${day}`;
  }

  private horaActual(): string {
    const d = new Date();
    return `${d.getHours().toString().padStart(2, '0')}:${d
      .getMinutes()
      .toString()
      .padStart(2, '0')}`;
  }

  private mapCriticidadToDb(c: Criticidad): 'baja' | 'media' | 'alta' {
    const v = String(c || '').toLowerCase();
    if (v.includes('alta')) return 'alta';
    if (v.includes('baja')) return 'baja';
    return 'media';
  }

  private async presentToast(message: string, color: 'success' | 'warning' | 'danger' | 'medium' = 'medium', duration = 1800) {
    (await this.toast.create({
      message,
      duration,
      color,
      position: 'top'
    })).present();
  }

  // ✅ inspector desde formulario (y fallback a nombre)
  private getInspectorName(): string {
    const fromForm = String(this.metaForm?.value?.inspector ?? '').trim();
    if (fromForm) return fromForm;

    const fromLocal =
      (localStorage.getItem('displayName') ||
        localStorage.getItem('nombre') ||
        '').trim();

    return fromLocal || 'No asignado';
  }

  async onFileSelected(ev: Event) {
    const input = ev.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = () => {
      this.hForm.patchValue({ evidencia: reader.result as string });
    };
    reader.readAsDataURL(file);

    await this.presentToast('Evidencia cargada.', 'success', 1200);
  }

  async onAgregar() {
    if (this.hForm.invalid) {
      await this.presentToast('Completa los campos del hallazgo (*)', 'warning', 1800);
      return;
    }

    const h: Hallazgo = { ...this.hForm.value };
    this.hallazgos.push(h);
    this.hForm.reset();

    if (!this.sessionKey) {
      this.sessionKey = `cphs_inspeccion_${Date.now()}`;
    }

    const stored: StoredInspection = {
      meta: this.metaForm.value,
      hallazgos: [...this.hallazgos],
      savedAt: new Date().toISOString(),
    };

    localStorage.setItem(this.sessionKey, JSON.stringify(stored));
    await this.presentToast('Hallazgo agregado.', 'success', 1200);

    if (this.metaForm.invalid) return;

    const alert = await this.alert.create({
      header: 'Finalizar inspección',
      message: '¿Deseas guardar la inspección con los hallazgos registrados?',
      buttons: [
        { text: 'Seguir agregando', role: 'cancel' },
        {
          text: 'Guardar',
          handler: async () => {
            await this.onGuardar();
          }
        }
      ]
    });

    await alert.present();
  }

  private async guardarEnSupabase(): Promise<string> {
    const inspectorNombre = this.getInspectorName();

    // ✅ Crea inspección guardando inspector en tabla inspecciones
    const inspeccion = await this.inspeccionesService.crearInspeccion({
      sede: this.metaForm.value.sede,
      area: this.metaForm.value.area,
      fecha: this.metaForm.value.fecha,
      estado: 'abierta',
      inspector: inspectorNombre,
    });

    const { data: userData, error: userErr } = await supabase.auth.getUser();
    if (userErr) throw userErr;

    const userId = userData.user?.id;
    if (!userId) throw new Error('Usuario no autenticado');

    const payloadHallazgos = this.hallazgos.map(h => ({
      inspeccion_id: inspeccion.id,
      created_by: userId,
      titulo: h.desc,
      descripcion: h.accion,
      categoria: h.tipoRiesgo,
      criticidad: this.mapCriticidadToDb(h.criticidad),
      estado: 'abierto',
      responsable: h.responsable,
      fecha_compromiso: h.fechaComp,
      evidencia: h.evidencia ?? null
    }));

    const { error } = await supabase
      .from('hallazgos')
      .insert(payloadHallazgos);

    if (error) throw error;

    return inspeccion.id;
  }

  async onGuardar() {
    if (this.saving) return;

    if (this.metaForm.invalid) {
      await this.presentToast('Completa los datos de la ficha (*)', 'warning', 1800);
      return;
    }

    if (this.hallazgos.length === 0) {
      await this.presentToast('Agrega al menos un hallazgo.', 'warning', 1800);
      return;
    }

    this.saving = true;

    try {
      const inspeccionId = await this.guardarEnSupabase();

      if (this.sessionKey) {
        localStorage.removeItem(this.sessionKey);
        this.sessionKey = null;
      }

      await this.presentToast(`✅ Inspección guardada (${inspeccionId})`, 'success', 1800);
      this.router.navigateByUrl('/historial', { replaceUrl: false });
    } catch (e: any) {
      await this.presentToast('❌ Error al guardar: ' + (e?.message ?? 'desconocido'), 'danger', 2600);
    } finally {
      this.saving = false;
    }
  }

  goInicio() {
    this.router.navigateByUrl('/inicio');
  }

  async onReset() {
    const alert = await this.alert.create({
      header: 'Vaciar formulario',
      message: '¿Deseas vaciar la ficha y los hallazgos?',
      buttons: [
        { text: 'Cancelar', role: 'cancel' },
        {
          text: 'Vaciar',
          role: 'destructive',
          handler: async () => {
            this.metaForm.reset({
              fecha: this.hoyISO(),
              hora: this.horaActual(),
            });
            this.hForm.reset();
            this.hallazgos = [];

            if (this.sessionKey) {
              localStorage.removeItem(this.sessionKey);
              this.sessionKey = null;
            }

            await this.presentToast('Formulario vaciado.', 'medium', 1200);
          },
        },
      ],
    });
    await alert.present();
  }

  goToUsuario() { this.router.navigateByUrl('/perfil'); }
  goToNuevaInspeccion() { this.router.navigateByUrl('/nuevainspeccion'); }
  goToHistorial() { this.router.navigateByUrl('/historial'); }

  cerrarSesion() {
    localStorage.removeItem('token');
    this.router.navigateByUrl('/login', { replaceUrl: true });
  }
}
