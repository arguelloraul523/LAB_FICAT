<template>
  <div class="ui-pagina">
    <header class="ui-cabecera">
      <div>
        <div class="ui-micro">LABFICAT · Resultados</div>
        <h1 class="ui-titulo q-mt-xs">Mis informes</h1>
        <p class="ui-subtitulo">Responde la encuesta para habilitar la descarga de tus resultados.</p>
      </div>
    </header>

    <div v-if="cargando" class="ui-panel ui-vacio">Cargando informes…</div>

    <div v-else-if="!filas.length" class="ui-panel">
      <EstadoVacio icono="description" texto="Aún no tienes informes disponibles.">
        <q-btn color="primary" outline no-caps icon="biotech" label="Ver mis muestras" :to="{ name: 'muestras' }" />
      </EstadoVacio>
    </div>

    <div v-else class="lista">
      <article v-for="(i, idx) in filas" :key="i._id" class="informe">
        <div class="folio">
          <span class="folio__num mono">{{ pad(idx) }}</span>
          <span class="folio__fecha">{{ formatDate(i.fechaValidacion || i.createdAt) }}</span>
        </div>

        <div class="informe__cuerpo">
          <div class="informe__cab">
            <div>
              <div class="row items-center q-gutter-sm">
                <span class="mono informe__codigo">{{ i.muestra?.codigoMuestra || 'Informe' }}</span>
                <EstadoBadge tipo="informe" :estado="i.estado" />
              </div>
              <div class="ui-dato-suave q-mt-xs">
                {{ i.estado === 'Aprobado' ? 'Aprobado' : 'Cargado' }}
                el {{ formatDate(i.fechaValidacion || i.createdAt) }}
              </div>
            </div>

            <div class="informe__acciones">
              <span v-if="encuestaDe(i)" class="ui-etiqueta">
                <q-icon name="fact_check" size="14px" /> Encuesta completada
              </span>
              <span v-else class="ui-etiqueta">
                <q-icon name="pending_actions" size="14px" /> Encuesta pendiente
              </span>

              <q-btn
                v-if="!encuestaDe(i)"
                color="primary"
                dense
                no-caps
                icon="fact_check"
                label="Responder encuesta"
                @click="abrirEncuesta(i)"
              />
              <q-btn
                v-else-if="i.estado === 'Aprobado'"
                color="primary"
                dense
                no-caps
                icon="download"
                label="Descargar PDF"
                @click="descargar(i)"
              />
              <span v-else class="ui-dato-suave">Esperando aprobación</span>
            </div>
          </div>
        </div>
      </article>
    </div>

    <q-dialog v-model="dialogo" persistent>
      <q-card style="width: 100%; max-width: 620px">
        <q-card-section>
          <div class="text-h6 text-weight-bold">Encuesta de satisfacción</div>
          <div class="text-caption text-grey-7 q-mt-xs">
            Califica cada pregunta de 1 a 5. Al enviarla podrás descargar el informe.
          </div>
        </q-card-section>

        <q-card-section class="q-pt-none">
          <q-form novalidate class="q-gutter-md" @submit="enviarEncuesta">
            <div v-if="!preguntas.length" class="text-grey-7">No hay preguntas activas por ahora.</div>

            <div class="row items-center justify-between">
              <span class="ui-micro">Preguntas</span>
              <span class="ui-dato-suave">{{ respondidas }} de {{ preguntas.length }} calificadas</span>
            </div>

            <div v-for="(p, idx) in preguntas" :key="p._id" class="pregunta">
              <div class="pregunta__texto">{{ idx + 1 }}. {{ p.texto }}</div>
              <q-rating v-model="respuestas[p._id]" :max="5" size="26px" color="primary" />
            </div>

            <q-input v-model="comentario" label="Comentario (opcional)" type="textarea" outlined dense autogrow />

            <div class="row justify-end q-gutter-sm">
              <q-btn flat label="Cancelar" color="grey-7" v-close-popup no-caps />
              <q-btn type="submit" color="primary" label="Enviar encuesta" :loading="guardando" no-caps />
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
import { useNotificar } from '@/composables/useNotificar'
import { formatDate } from '@/utils/formato'
import EstadoBadge from '@/components/UI/EstadoBadge.vue'
import EstadoVacio from '@/components/UI/EstadoVacio.vue'

const { notificarOk, notificarError } = useNotificar()

const filas = ref([])
const encuestas = ref(new Map())
const preguntas = ref([])
const cargando = ref(false)
const guardando = ref(false)
const dialogo = ref(false)
const solicitud = ref(null)
const comentario = ref('')
const respuestas = reactive({})

// Los listados traen `solicitud` populada; el cruce debe usar siempre su _id.
const idDe = (v) => String(v?._id || v || '')
const encuestaDe = (row) => encuestas.value.get(idDe(row.muestra?.solicitud))
const pad = (i) => String(i + 1).padStart(2, '0')
const respondidas = computed(() => preguntas.value.filter((p) => respuestas[p._id] >= 1).length)

async function cargar() {
  cargando.value = true
  try {
    const [inf, enc] = await Promise.all([get('/informes'), get('/encuestas')])
    filas.value = inf.data || []
    encuestas.value = new Map((enc.data || []).map((e) => [idDe(e.solicitud), e]))
  } catch (e) {
    notificarError(e, 'No se pudieron cargar tus informes')
  } finally {
    cargando.value = false
  }
}

async function abrirEncuesta(row) {
  solicitud.value = idDe(row.muestra?.solicitud) || null
  comentario.value = ''
  Object.keys(respuestas).forEach((k) => delete respuestas[k])
  dialogo.value = true
  try {
    const data = await get('/encuestas/preguntas')
    preguntas.value = (data.data || []).filter((p) => p.activa !== false)
  } catch (e) {
    notificarError(e, 'No se pudieron cargar las preguntas')
  }
}

async function enviarEncuesta() {
  const faltan = preguntas.value.filter((p) => !(respuestas[p._id] >= 1))
  if (faltan.length) {
    notificarError(`Califica las ${faltan.length} pregunta(s) pendientes`)
    return
  }

  guardando.value = true
  try {
    await post('/encuestas', {
      solicitud: solicitud.value,
      comentario: comentario.value || undefined,
      respuestas: preguntas.value.map((p) => ({ pregunta: p._id, calificacion: respuestas[p._id] })),
    })
    notificarOk('Encuesta enviada. Ya puedes descargar tu informe.')
    dialogo.value = false
    cargar()
  } catch (e) {
    notificarError(e, 'No se pudo enviar la encuesta')
  } finally {
    guardando.value = false
  }
}

async function descargar(row) {
  try {
    const blob = await get(`/informes/${row._id}/pdf`, { responseType: 'blob' })
    const url = URL.createObjectURL(new Blob([blob], { type: 'application/pdf' }))
    const a = document.createElement('a')
    a.href = url
    a.download = `informe-${row.muestra?.codigoMuestra || row._id}.pdf`
    a.click()
    URL.revokeObjectURL(url)
  } catch (e) {
    notificarError(e, 'Completa la encuesta para descargar el informe')
  }
}

onMounted(cargar)
</script>

<style scoped>
.lista { display: flex; flex-direction: column; gap: 14px; }
.informe {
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
  background: var(--ui-surface-soft);
}
.folio__num { font-size: 18px; font-weight: 700; color: var(--ui-green); line-height: 1; }
.folio__fecha { font-size: 10px; text-align: center; color: var(--ui-ink-soft); }

.informe__cuerpo { padding: 14px 18px; }
.informe__cab {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  flex-wrap: wrap;
}
.informe__codigo { font-size: 16px; font-weight: 700; color: var(--ui-ink); letter-spacing: -0.01em; }
.informe__acciones { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }

.pregunta { border-left: 2px solid var(--ui-line); padding-left: 12px; }
.pregunta__texto { font-size: 13px; font-weight: 600; color: var(--ui-ink); margin-bottom: 4px; }

@media (max-width: 767px) {
  .informe { grid-template-columns: 1fr; }
  .folio {
    flex-direction: row;
    align-items: center;
    justify-content: space-between;
    padding: 8px 16px;
    border-right: 0;
    border-bottom: 1px solid var(--ui-line);
  }
  .folio__fecha { text-align: left; }
}
</style>
