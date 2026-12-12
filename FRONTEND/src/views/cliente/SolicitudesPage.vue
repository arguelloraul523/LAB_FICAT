<template>
  <div class="ui-pagina">
    <header class="ui-cabecera">
      <div>
        <h1 class="ui-titulo">Solicitudes</h1>
        <p class="ui-subtitulo">Tu expediente activo y el historial de tus pre-solicitudes.</p>
      </div>
      <q-btn no-caps color="primary" icon="add" label="Nueva pre-solicitud" @click="abrir" />
    </header>

    <!-- Expediente en foco: la solicitud que el cliente debe mirar al volver -->
    <section v-if="destacada" class="ui-panel expediente">
      <div class="expediente__cab">
        <div class="expediente__datos">
          <div class="ui-micro">Expediente en curso</div>
          <div class="expediente__linea">
            <span class="expediente__codigo mono">{{ destacada.codigoPresolicitud }}</span>
            <EstadoBadge tipo="solicitud" :estado="destacada.estado" />
          </div>
          <div class="expediente__desc">{{ destacada.descripcionMuestra || 'Muestra sin descripción' }}</div>
          <div class="expediente__meta">
            <template v-if="destacada.origen">{{ destacada.origen }} · </template>
            Radicada el {{ formatDate(destacada.createdAt || destacada.fechaCreacion) }}
            <template v-if="destacada.examenes?.length"> · {{ destacada.examenes.length }} análisis</template>
          </div>
        </div>
      </div>

      <ol class="riel">
        <li
          v-for="(etapa, i) in FLUJO"
          :key="etapa"
          class="riel__paso"
          :class="{ 'riel__paso--hecho': i < pasoActual, 'riel__paso--actual': i === pasoActual }"
        >
          <span v-if="i" class="riel__linea" :class="{ 'riel__linea--hecha': i <= pasoActual }" aria-hidden="true" />
          <span class="riel__punto">
            <q-icon v-if="i < pasoActual" name="check" size="14px" />
            <template v-else>{{ i + 1 }}</template>
          </span>
          <span class="riel__texto">{{ etapa }}</span>
        </li>
      </ol>
    </section>

    <!-- Historial -->
    <div class="historial-cab">
      <span class="ui-micro">Historial · {{ historial.length }}</span>
    </div>

    <div class="ui-panel">
      <div v-for="s in historial" :key="s._id" class="ui-fila">
        <div class="col">
          <div class="ui-dato-fuerte mono">{{ s.codigoPresolicitud }}</div>
          <div class="ui-dato-suave">
            {{ s.descripcionMuestra || 'Sin descripción' }}
            <template v-if="s.origen"> · {{ s.origen }}</template>
            <template v-if="auth.rol === 'Administrador'"> · {{ s.cliente }}</template>
          </div>
        </div>
        <EstadoBadge tipo="solicitud" :estado="s.estado" />
        <span class="ui-dato-suave gt-xs">{{ formatDate(s.createdAt || s.fechaCreacion) }}</span>
      </div>

      <EstadoVacio
        v-if="!historial.length && !cargando"
        icono="description"
        :texto="filas.length ? 'No hay otras solicitudes en el historial.' : 'Aún no hay pre-solicitudes radicadas. Usa «Nueva pre-solicitud» para empezar.'"
      />
      <div v-if="cargando" class="ui-vacio">Cargando solicitudes…</div>
    </div>

    <!-- Diálogo: nueva pre-solicitud -->
    <q-dialog v-model="dialogo">
      <q-card style="width: 100%; max-width: 560px">
        <q-card-section>
          <div class="text-h6 text-weight-bold">Nueva pre-solicitud</div>
          <div class="text-caption text-grey-7 q-mt-xs">
            Describe la muestra y los análisis. El laboratorio la revisará y emitirá la cotización.
          </div>
        </q-card-section>
        <q-card-section class="q-pt-none">
          <q-form novalidate @submit="crear" class="q-gutter-md">
            <EncabezadoSeccion titulo="La muestra" />
            <q-select v-model="form.tipoMuestra" label="Tipo de muestra / matriz" outlined dense :options="tipos" option-label="nombre" option-value="_id" emit-value map-options lazy-rules :rules="[obligatorio()]" />
            <q-input v-model="form.descripcionMuestra" label="Descripción de la muestra" outlined dense lazy-rules :rules="[obligatorio()]" />
            <q-select v-model="form.origen" label="Origen" outlined dense :options="['Rural', 'Industrial', 'Doméstico']" lazy-rules :rules="[obligatorio()]" />
            <q-input v-model="form.cantidadEstimada" label="Cantidad estimada disponible" outlined dense lazy-rules :rules="[obligatorio()]" />

            <EncabezadoSeccion titulo="Los análisis" />
            <q-select v-model="form.examenes" label="Análisis de interés (opcional)" outlined dense multiple use-chips :options="examenes" option-label="nombre" option-value="_id" emit-value map-options />
            <div class="text-caption text-grey-7">
              Si no eliges análisis, el laboratorio te sugerirá una batería según la muestra.
            </div>

            <div class="row justify-end q-gutter-sm">
              <q-btn flat label="Cancelar" color="grey-7" v-close-popup no-caps />
              <q-btn type="submit" color="primary" label="Enviar" :loading="guardando" no-caps />
            </div>
          </q-form>
        </q-card-section>
      </q-card>
    </q-dialog>
  </div>
</template>

<script setup>
import { computed, onMounted, reactive, ref } from 'vue'
import { get, post } from '@/services/api.service'
import { useCatalogoStore } from '@/store/catalogo'
import { useAuthStore } from '@/store/auth'
import { useNotificar } from '@/composables/useNotificar'
import { formatDate } from '@/utils/formato'
import { obligatorio } from '@/utils/reglas'
import EncabezadoSeccion from '@/components/UI/EncabezadoSeccion.vue'
import EstadoBadge from '@/components/UI/EstadoBadge.vue'
import EstadoVacio from '@/components/UI/EstadoVacio.vue'

const { notificarOk, notificarError } = useNotificar()
const catalogo = useCatalogoStore()
const auth = useAuthStore()

const cargando = ref(false)
const guardando = ref(false)
const dialogo = ref(false)
const filas = ref([])
const tipos = ref([])
const examenes = ref([])

const form = reactive({
  tipoMuestra: null,
  descripcionMuestra: '',
  origen: 'Rural',
  cantidadEstimada: '',
  examenes: [],
})

// Etapas del expediente.
const FLUJO = ['Radicada', 'Cotización', 'Pago', 'Laboratorio', 'Informe']
const INDICE = {
  'Pre-solicitud': 0,
  Cotizada: 1,
  'No aceptada': 1,
  'Pendiente de pago': 2,
  Pagada: 3,
  'En proceso': 3,
  Finalizada: 4,
  Cancelada: 2,
}

// Expediente destacado: la solicitud activa más reciente (o la última si todas cerraron).
const destacada = computed(() => {
  const orden = [...filas.value].sort(
    (a, b) => new Date(b.createdAt || b.fechaCreacion) - new Date(a.createdAt || a.fechaCreacion)
  )
  const activas = orden.filter((s) => !['Finalizada', 'Cancelada', 'No aceptada'].includes(s.estado))
  return activas[0] || orden[0] || null
})

const historial = computed(() =>
  filas.value.filter((s) => s._id !== destacada.value?._id)
)

const pasoActual = computed(() => INDICE[destacada.value?.estado] ?? 0)

async function cargar() {
  cargando.value = true
  try {
    const data = await get('/solicitudes')
    filas.value = (data.data || []).map((s) => {
      const u = s.usuario || {}
      const nombre = `${u.nombres || ''} ${u.apellidos || ''}`.trim()
      return { ...s, cliente: nombre || u.correo || '—' }
    })
  } catch (e) {
    notificarError(e, 'No se pudieron cargar las solicitudes')
  } finally {
    cargando.value = false
  }
}

async function abrir() {
  try {
    if (!tipos.value.length) tipos.value = await catalogo.listarTiposMuestra()
    if (!examenes.value.length) examenes.value = await catalogo.listarExamenes({ limite: 50 })
    dialogo.value = true
  } catch (e) {
    notificarError(e, 'No se pudo cargar el catálogo')
  }
}

async function crear() {
  guardando.value = true
  try {
    await post('/solicitudes', form)
    notificarOk('Pre-solicitud creada')
    dialogo.value = false
    Object.assign(form, { tipoMuestra: null, descripcionMuestra: '', origen: 'Rural', cantidadEstimada: '', examenes: [] })
    await cargar()
  } catch (e) {
    notificarError(e, 'No se pudo crear la solicitud')
  } finally {
    guardando.value = false
  }
}

onMounted(cargar)
</script>

<style scoped>
/* Expediente en foco */
.expediente { padding: 20px 22px 16px; }
.expediente__cab {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 24px;
}
.expediente__datos { min-width: 0; }
.expediente__linea {
  display: flex;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
  margin-top: 4px;
}
.expediente__codigo {
  font-size: 21px;
  font-weight: 700;
  color: var(--ui-ink);
}
.expediente__desc {
  font-size: 13.5px;
  color: var(--ui-ink);
  margin-top: 2px;
}
.expediente__meta {
  font-size: 12px;
  color: var(--ui-ink-soft);
  margin-top: 4px;
}

/* Riel de etapas */
.riel {
  list-style: none;
  display: flex;
  margin: 20px 0 4px;
  padding: 0;
}
.riel__paso {
  position: relative;
  flex: 1 1 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
}
.riel__linea {
  position: absolute;
  top: 10px;
  left: -50%;
  width: 100%;
  height: 2px;
  background: var(--ui-line);
}
.riel__linea--hecha { background: var(--ui-green); }
.riel__punto {
  position: relative;
  z-index: 1;
  width: 22px;
  height: 22px;
  border-radius: 50%;
  border: 2px solid var(--ui-line);
  background: #fff;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 11px;
  font-weight: 700;
  color: var(--ui-ink-soft);
}
.riel__paso--hecho .riel__punto {
  background: var(--ui-green);
  border-color: var(--ui-green);
  color: #fff;
}
.riel__paso--actual .riel__punto {
  border-color: var(--ui-green);
  color: var(--ui-green);
  box-shadow: 0 0 0 4px var(--ui-green-soft);
}
.riel__texto {
  font-size: 11px;
  color: var(--ui-ink-soft);
  text-align: center;
}
.riel__paso--hecho .riel__texto,
.riel__paso--actual .riel__texto {
  color: var(--ui-ink);
  font-weight: 600;
}

/* Encabezado del historial */
.historial-cab {
  display: flex;
  align-items: center;
  margin-top: 4px;
}

@media (max-width: 639px) {
  .riel__texto { font-size: 9.5px; }
  .riel__punto { width: 20px; height: 20px; }
  .riel__linea { top: 9px; }
}
</style>
