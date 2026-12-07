<template>
  <div>
    <EncabezadoPagina
      titulo="Mis informes"
      subtitulo="Descarga los resultados (RF-25) después de responder la encuesta de satisfacción (RF-26)"
      icono="description"
    />

    <TablaDatos
      :filas="filas"
      :columnas="columnas"
      :cargando="cargando"
      mensaje-vacio="Aún no tienes informes disponibles"
    >
      <template #body-cell-codigo="props">
        <q-td :props="props">
          <span class="text-weight-medium">{{ props.row.muestra?.codigoMuestra || '—' }}</span>
        </q-td>
      </template>

      <template #body-cell-estado="props">
        <q-td :props="props">
          <q-badge :color="props.value === 'Aprobado' ? 'positive' : 'warning'" text-color="white">
            {{ props.value }}
          </q-badge>
        </q-td>
      </template>

      <template #body-cell-fecha="props">
        <q-td :props="props">{{ formatDate(props.row.fechaValidacion || props.row.createdAt) }}</q-td>
      </template>

      <template #body-cell-acciones="props">
        <q-td :props="props">
          <q-btn
            v-if="!encuestas.has(String(props.row.muestra?.solicitud))"
            flat
            dense
            color="warning"
            icon="fact_check"
            label="Encuesta"
            no-caps
            @click="abrirEncuesta(props.row)"
          />
          <q-btn
            v-else-if="props.row.estado === 'Aprobado'"
            flat
            dense
            color="primary"
            icon="download"
            label="Descargar"
            no-caps
            @click="descargar(props.row)"
          />
          <span v-else class="text-caption text-grey-7">Esperando aprobación</span>
        </q-td>
      </template>

      <template #vacio>
        <div class="text-caption text-grey-7 q-mb-sm">
          Aquí aparecerá el informe cuando el laboratorio lo apruebe. Mientras tanto puedes
          seguir el avance de tus muestras.
        </div>
        <q-btn color="primary" outline icon="biotech" label="Ver mis muestras" no-caps :to="{ name: 'muestras' }" />
      </template>
    </TablaDatos>

    <q-dialog v-model="dialogo" persistent>
      <q-card style="width: 100%; max-width: 620px">
        <q-card-section>
          <div class="text-h6 text-weight-bold">Encuesta de satisfacción</div>
          <div class="text-caption text-grey-7">
            Todas las preguntas son obligatorias (escala 1 a 5). Al enviarla podrás descargar el informe.
          </div>
        </q-card-section>

        <q-card-section class="q-pt-none">
          <q-form novalidate class="q-gutter-md" @submit="enviarEncuesta">
            <div v-if="!preguntas.length" class="text-grey-7">
              No hay preguntas activas por ahora.
            </div>

            <div v-for="p in preguntas" :key="p._id" class="pregunta">
              <div class="text-body2 q-mb-xs">{{ p.texto }}</div>
              <q-rating v-model="respuestas[p._id]" :max="5" size="28px" color="primary" />
            </div>

            <q-input
              v-model="comentario"
              label="Comentario (opcional)"
              type="textarea"
              outlined
              dense
              autogrow
            />

            <div class="row justify-end q-gutter-sm">
              <q-btn flat label="Cancelar" color="grey-7" v-close-popup no-caps />
              <q-btn
                type="submit"
                color="primary"
                label="Enviar encuesta"
                :loading="guardando"
                no-caps
              />
            </div>
          </q-form>
        </q-card-section>
      </q-card>
    </q-dialog>
  </div>
</template>

<script setup>
import { onMounted, reactive, ref } from 'vue'
import EncabezadoPagina from '@/components/Encabezados/EncabezadoPagina.vue'
import TablaDatos from '@/components/Tables/TablaDatos.vue'
import { get, post } from '@/services/api.service'
import { useNotificar } from '@/composables/useNotificar'
import { formatDate } from '@/utils/formato'

const { notificarOk, notificarError } = useNotificar()

const filas = ref([])
const encuestas = ref(new Set())
const preguntas = ref([])
const cargando = ref(false)
const guardando = ref(false)
const dialogo = ref(false)
const solicitud = ref(null)
const comentario = ref('')
const respuestas = reactive({})

const columnas = [
  { name: 'codigo', label: 'Muestra', field: 'muestra', align: 'left' },
  { name: 'estado', label: 'Estado', field: 'estado', align: 'left' },
  { name: 'fecha', label: 'Fecha', field: 'fechaValidacion', align: 'left' },
  { name: 'acciones', label: 'Acciones', field: '', align: 'left' },
]

async function cargar() {
  cargando.value = true
  try {
    const [inf, enc] = await Promise.all([get('/informes'), get('/encuestas')])
    filas.value = inf.data || []
    encuestas.value = new Set((enc.data || []).map((e) => String(e.solicitud)))
  } catch (e) {
    notificarError(e, 'No se pudieron cargar tus informes')
  } finally {
    cargando.value = false
  }
}

async function abrirEncuesta(row) {
  solicitud.value = row.muestra?.solicitud || null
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
.pregunta {
  border-left: 3px solid var(--q-primary);
  padding-left: 12px;
}
</style>
