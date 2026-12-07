<template>
  <div>
    <EncabezadoPagina
      titulo="Preguntas de encuesta"
      subtitulo="Catálogo de la encuesta de satisfacción (RF-26). Todas las activas son obligatorias para el cliente"
      icono="fact_check"
    />

    <TablaDatos
      :filas="filas"
      :columnas="columnas"
      :cargando="cargando"
      mensaje-vacio="No hay preguntas registradas"
    >
      <template #body-cell-activa="props">
        <q-td :props="props">
          <q-badge :color="props.value ? 'positive' : 'grey-6'" text-color="white">
            {{ props.value ? 'Activa' : 'Inactiva' }}
          </q-badge>
        </q-td>
      </template>

      <template #body-cell-acciones="props">
        <q-td :props="props">
          <q-btn flat dense color="primary" icon="edit" @click="abrir(props.row)">
            <q-tooltip>Editar</q-tooltip>
          </q-btn>
          <q-btn flat dense color="negative" icon="delete" @click="eliminar(props.row)">
            <q-tooltip>Eliminar</q-tooltip>
          </q-btn>
        </q-td>
      </template>

      <template #acciones-tabla>
        <q-btn color="primary" icon="add" label="Nueva pregunta" no-caps @click="abrir()" />
      </template>

      <template #vacio>
        <q-btn color="primary" icon="add" label="Crear la primera pregunta" no-caps @click="abrir()" />
        <div class="text-caption text-grey-7 q-mt-sm">
          Sin preguntas activas la encuesta se envía vacía y no bloquea la descarga del informe.
        </div>
      </template>
    </TablaDatos>

    <q-dialog v-model="dialogo" persistent>
      <q-card style="width: 100%; max-width: 520px">
        <q-card-section>
          <div class="text-h6 text-weight-bold">{{ editando ? 'Editar' : 'Nueva' }} pregunta</div>
          <div class="text-caption text-grey-7">
            Se responde en escala de 1 a 5 (calificación).
          </div>
        </q-card-section>

        <q-card-section class="q-pt-none">
          <q-form novalidate class="q-gutter-md" @submit="guardar">
            <q-input
              v-model="form.texto"
              label="Texto de la pregunta"
              type="textarea"
              outlined
              dense
              autogrow
              lazy-rules
              :rules="[(v) => !!String(v || '').trim() || 'Escribe la pregunta']"
            />
            <q-toggle v-model="form.activa" label="Activa (obligatoria en la encuesta)" />
            <div class="row justify-end q-gutter-sm">
              <q-btn flat label="Cancelar" color="grey-7" v-close-popup no-caps />
              <q-btn
                type="submit"
                color="primary"
                :label="editando ? 'Guardar' : 'Crear'"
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
import { get, post, put, del } from '@/services/api.service'
import { useNotificar } from '@/composables/useNotificar'
import { useConfirmar } from '@/composables/useConfirmar'

const { notificarOk, notificarError } = useNotificar()
const { confirmar } = useConfirmar()

const filas = ref([])
const cargando = ref(false)
const guardando = ref(false)
const dialogo = ref(false)
const editando = ref(null)

const form = reactive({ texto: '', tipo: 'Calificación', activa: true })

const columnas = [
  { name: 'texto', label: 'Pregunta', field: 'texto', align: 'left' },
  { name: 'tipo', label: 'Tipo', field: 'tipo', align: 'left' },
  { name: 'activa', label: 'Estado', field: 'activa', align: 'left' },
  { name: 'acciones', label: 'Acciones', field: '', align: 'left' },
]

async function cargar() {
  cargando.value = true
  try {
    const data = await get('/encuestas/preguntas')
    filas.value = data.data || []
  } catch (e) {
    notificarError(e, 'No se pudieron cargar las preguntas')
  } finally {
    cargando.value = false
  }
}

function abrir(pregunta = null) {
  editando.value = pregunta
  form.texto = pregunta?.texto || ''
  form.tipo = pregunta?.tipo || 'Calificación'
  form.activa = pregunta ? pregunta.activa !== false : true
  dialogo.value = true
}

async function guardar() {
  guardando.value = true
  try {
    if (editando.value) {
      await put(`/encuestas/preguntas/${editando.value._id}`, { ...form })
      notificarOk('Pregunta actualizada')
    } else {
      await post('/encuestas/preguntas', { ...form })
      notificarOk('Pregunta creada')
    }
    dialogo.value = false
    cargar()
  } catch (e) {
    notificarError(e, 'No se pudo guardar la pregunta')
  } finally {
    guardando.value = false
  }
}

async function eliminar(pregunta) {
  const ok = await confirmar({
    titulo: 'Eliminar pregunta',
    mensaje: 'Las encuestas ya respondidas conservan su registro.',
    textoOk: 'Eliminar',
    color: 'negative',
  })
  if (!ok) return
  try {
    await del(`/encuestas/preguntas/${pregunta._id}`)
    notificarOk('Pregunta eliminada')
    cargar()
  } catch (e) {
    notificarError(e, 'No se pudo eliminar la pregunta')
  }
}

onMounted(cargar)
</script>
