<template>
  <div class="ui-pagina">
    <header class="ui-cabecera">
      <div>
        <div class="ui-micro">LABFICAT · Bitácora de ensayos</div>
        <h1 class="ui-titulo q-mt-xs">Mis muestras</h1>
        <p class="ui-subtitulo">Avance de tus análisis dentro del laboratorio.</p>
      </div>
    </header>

    <div v-if="cargando" class="ui-panel ui-vacio">Cargando muestras…</div>

    <div v-else-if="!filas.length" class="ui-panel">
      <EstadoVacio icono="biotech" texto="Aún no tienes muestras registradas.">
        <q-btn no-caps color="primary" size="sm" label="Ver mis solicitudes" :to="{ name: 'solicitudes' }" />
      </EstadoVacio>
    </div>

    <div v-else class="bitacora">
      <article v-for="(m, idx) in filas" :key="m._id" class="hoja">
        <div class="folio">
          <span class="folio__num mono">{{ pad(idx) }}</span>
          <span class="folio__fecha">{{ formatDate(m.fechaIngreso) }}</span>
        </div>

        <div class="hoja__cuerpo">
          <div class="hoja__cab">
            <div class="hoja__titu">
              <div class="row items-center q-gutter-sm">
                <span class="mono hoja__codigo">{{ m.codigoMuestra || '—' }}</span>
                <span v-if="m.prioridad" :class="m.prioridad === 'A1' ? 'prioridad-a1' : 'prioridad-a2'">{{ m.prioridad }}</span>
                <EstadoBadge tipo="muestra" :estado="m.estado" />
              </div>
              <div class="ui-dato-suave q-mt-xs">{{ m.matrizMuestra || 'Muestra' }}</div>
            </div>

            <div class="hoja__datos">
              <div><span class="ui-micro">Ingreso</span><span>{{ formatDate(m.fechaIngreso) }}</span></div>
              <div><span class="ui-micro">Turno</span><span>{{ m.numeroTurno || '—' }}</span></div>
              <div><span class="ui-micro">Prioridad</span><span>{{ m.prioridad || '—' }}</span></div>
            </div>
          </div>

          <div v-if="nombres(m).length" class="examenes">
            <div class="ui-micro">Ensayos · {{ nombres(m).length }}</div>
            <div class="examenes__lista">
              <div v-for="n in nombres(m)" :key="n" class="examen">
                <q-icon name="science" size="13px" />
                <span class="ellipsis">{{ n }}</span>
              </div>
            </div>
          </div>

          <div v-if="cancelada(m)" class="ui-nota hoja__alerta">
            Esta muestra fue rechazada o cancelada. Revisa tus notificaciones para conocer el motivo.
          </div>

          <div class="proceso">
            <div class="proceso__cab">
              <span class="ui-micro">Avance del proceso</span>
              <span v-if="m.porcentajeAvance != null" class="proceso__pct mono">{{ m.porcentajeAvance }}%</span>
            </div>
            <SeguimientoMuestra :etapa="m.etapaActual" :avance="m.porcentajeAvance" :cancelada="cancelada(m)" />
          </div>

          <div v-if="m.etapaActual === 'Finalizada'" class="hoja__pie">
            <span class="ui-dato-suave">Análisis finalizado el {{ formatDate(m.updatedAt) }}.</span>
            <q-btn flat dense no-caps color="primary" icon="description" label="Ver mis informes" :to="{ name: 'informes' }" />
          </div>
        </div>
      </article>
    </div>
  </div>
</template>

<script setup>
import { onMounted, ref } from 'vue'
import { get } from '@/services/api.service'
import { useNotificar } from '@/composables/useNotificar'
import { formatDate } from '@/utils/formato'
import EstadoBadge from '@/components/UI/EstadoBadge.vue'
import EstadoVacio from '@/components/UI/EstadoVacio.vue'
import SeguimientoMuestra from '@/components/Cliente/SeguimientoMuestra.vue'

const { notificarError } = useNotificar()
const filas = ref([])
const cargando = ref(false)

const pad = (i) => String(i + 1).padStart(2, '0')
const cancelada = (m) => m.etapaActual === 'Cancelada' || m.estado === 'Rechazada'
const nombres = (m) => (m.examenes || []).map((e) => e.examen?.nombre).filter(Boolean)

onMounted(async () => {
  cargando.value = true
  try {
    const data = await get('/muestras')
    filas.value = data.data || []
  } catch (e) {
    notificarError(e, 'No se pudieron cargar las muestras')
  } finally {
    cargando.value = false
  }
})
</script>

<style scoped>
.bitacora { display: flex; flex-direction: column; gap: 18px; }

.hoja {
  display: grid;
  grid-template-columns: 78px minmax(0, 1fr);
  background: var(--ui-surface);
  border: 1px solid var(--ui-line);
  border-radius: var(--ui-radius);
  overflow: hidden;
}
.folio {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  padding: 16px 8px;
  border-right: 1px solid var(--ui-line);
  border-left: 3px solid var(--ui-green);
  background: var(--ui-surface-soft);
}
.folio__num { font-size: 18px; font-weight: 700; color: var(--ui-green); line-height: 1; }
.folio__fecha { font-size: 10px; text-align: center; color: var(--ui-ink-soft); }

.hoja__cuerpo { display: flex; flex-direction: column; gap: 14px; padding: 16px 18px; }
.hoja__cab { display: flex; align-items: flex-start; justify-content: space-between; gap: 18px; flex-wrap: wrap; }
.hoja__titu { min-width: 0; }
.hoja__codigo { font-size: 16px; font-weight: 700; color: var(--ui-ink); letter-spacing: -0.01em; }
.hoja__datos {
  display: grid;
  grid-template-columns: repeat(3, minmax(64px, 1fr));
  gap: 14px;
}
.hoja__datos > div { display: flex; flex-direction: column; gap: 2px; font-size: 12.5px; color: var(--ui-ink); }
.hoja__datos .mono { font-weight: 700; }

.proceso {
  border-top: 1px solid var(--ui-line);
  padding-top: 12px;
}
.proceso__cab {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 12px;
}
.proceso__pct { font-size: 12px; font-weight: 700; color: var(--ui-green); }

.examenes { border-top: 1px solid var(--ui-line); padding-top: 12px; }
.examenes__lista {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0 24px;
  margin-top: 6px;
}
.examen {
  display: flex;
  align-items: center;
  gap: 7px;
  padding: 7px 0;
  border-bottom: 1px solid var(--ui-line);
  font-size: 12.5px;
  color: var(--ui-ink);
  min-width: 0;
}
.examen q-icon { color: var(--ui-green); flex-shrink: 0; }

.hoja__alerta { border-color: var(--ui-red-soft); background: var(--ui-red-soft); color: var(--ui-red); }
.hoja__pie {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
  padding-top: 12px;
  border-top: 1px solid var(--ui-line);
}

@media (max-width: 767px) {
  .hoja { grid-template-columns: 1fr; }
  .folio {
    flex-direction: row;
    align-items: center;
    justify-content: space-between;
    padding: 8px 16px;
    border-right: 0;
    border-left: 0;
    border-bottom: 1px solid var(--ui-line);
  }
  .folio__fecha { text-align: left; }
  .hoja__datos { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .examenes__lista { grid-template-columns: 1fr; }
}
</style>
