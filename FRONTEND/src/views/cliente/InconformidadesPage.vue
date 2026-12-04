<template>
  <div>
    <EncabezadoPagina titulo="PQR" subtitulo="Peticiones, quejas y reclamos" icono="feedback">
      <template #acciones>
        <q-btn v-if="esCliente" color="primary" icon="add" label="Nueva PQR" no-caps @click="abrirNueva" />
        <q-btn flat color="primary" icon="refresh" label="Actualizar" no-caps @click="cargar" />
      </template>
    </EncabezadoPagina>

    <TablaDatos :filas="filas" :columnas="columnas" :cargando="cargando" mensaje-vacio="No hay PQR registradas">
      <template #body-cell-tipo="props">
        <q-td :props="props"><q-badge :color="colorTipo(props.value)" text-color="white">{{ props.value }}</q-badge></q-td>
      </template>
      <template #body-cell-estado="props">
        <q-td :props="props"><q-badge :color="colorEstado(props.value)" text-color="white">{{ props.value }}</q-badge></q-td>
      </template>
      <template #body-cell-respuesta="props">
        <q-td :props="props"><span class="text-caption">{{ props.value || '—' }}</span></q-td>
      </template>
      <template #body-cell-acciones="props">
        <q-td :props="props">
          <template v-if="esAdmin">
            <q-btn flat dense color="primary" icon="rate_review" label="Gestionar" no-caps @click="abrirGestion(props.row)" />
            <q-btn flat dense color="negative" icon="delete" label="Eliminar" no-caps @click="eliminar(props.row)" />
          </template>
        </q-td>
      </template>
    </TablaDatos>

    <!-- Diálogo: nueva PQR (Cliente) -->
    <q-dialog v-model="dialogoNueva">
      <q-card style="width: 100%; max-width: 520px">
        <q-card-section><div class="text-h6 text-weight-bold">Nueva PQR</div></q-card-section>
        <q-card-section>
          <q-form novalidate @submit="crear" class="q-gutter-md">
            <q-select v-model="formNueva.tipo" label="Tipo" outlined dense :options="tipos" lazy-rules :rules="[obligatorio('Obligatorio')]" />
            <q-input v-model="formNueva.categoria" label="Categoría (opcional)" outlined dense />
            <q-input v-model="formNueva.descripcion" label="Descripción" outlined dense type="textarea" autogrow lazy-rules :rules="[obligatorio('Obligatorio')]" />
            <div class="row justify-end q-gutter-sm">
              <q-btn flat label="Cancelar" color="grey-7" v-close-popup no-caps />
              <q-btn type="submit" color="primary" label="Enviar" :loading="guardando" no-caps />
            </div>
          </q-form>
        </q-card-section>
      </q-card>
    </q-dialog>

    <!-- Diálogo: gestionar PQR (Administrador) -->
    <q-dialog v-model="dialogoGestion">
      <q-card style="width: 100%; max-width: 520px">
        <q-card-section>
          <div class="text-h6 text-weight-bold">Gestionar PQR</div>
          <div class="text-caption text-grey-7">{{ pqrSel?.tipo }} · {{ pqrSel?.usuario?.correo || '' }}</div>
        </q-card-section>
        <q-card-section>
          <q-form novalidate @submit="gestionar" class="q-gutter-md">
            <q-select v-model="formGestion.estado" label="Nuevo estado" outlined dense :options="estadosSiguientes" lazy-rules :rules="[obligatorio('Obligatorio')]" />
            <q-input
              v-model="formGestion.respuesta"
              label="Respuesta"
              outlined
              dense
              type="textarea"
              autogrow
              lazy-rules
              :rules="formGestion.estado === 'Resuelta' ? [obligatorio('La respuesta es obligatoria al resolver')] : []"
            />
            <div class="row justify-end q-gutter-sm">
              <q-btn flat label="Cancelar" color="grey-7" v-close-popup no-caps />
              <q-btn type="submit" color="primary" label="Guardar" :loading="guardando" no-caps />
            </div>
          </q-form>
        </q-card-section>
      </q-card>
    </q-dialog>
  </div>
</template>

<script setup>
import { computed, onMounted, reactive, ref } from 'vue'
import EncabezadoPagina from '@/components/Encabezados/EncabezadoPagina.vue'
import TablaDatos from '@/components/Tables/TablaDatos.vue'
import { get, post, put, del } from '@/services/api.service'
import { useAuthStore } from '@/store/auth'
import { useNotificar } from '@/composables/useNotificar'
import { useConfirmar } from '@/composables/useConfirmar'
import { obligatorio } from '@/utils/reglas'

const { notificarOk, notificarError, validacionFallida } = useNotificar()
const { confirmar } = useConfirmar()
const auth = useAuthStore()

const esAdmin = computed(() => auth.tieneRol(['Administrador']))
const esCliente = computed(() => auth.rol === 'Cliente')

const filas = ref([])
const cargando = ref(false)
const guardando = ref(false)
const dialogoNueva = ref(false)
const dialogoGestion = ref(false)
const pqrSel = ref(null)

const tipos = ['Petición', 'Queja', 'Reclamo']

// Estados válidos de PQR (RF-31): Abierta → En revisión → Resuelta → Cerrada.
const TRANSICIONES_PQR = {
  Abierta: ['En revisión'],
  'En revisión': ['Resuelta'],
  Resuelta: ['Cerrada', 'En revisión'],
  Cerrada: [],
}

const formNueva = reactive({ tipo: 'Petición', categoria: '', descripcion: '' })
const formGestion = reactive({ estado: '', respuesta: '' })

const estadosSiguientes = computed(() => TRANSICIONES_PQR[pqrSel.value?.estado] || [])

const columnas = computed(() => {
  const base = [
    { name: 'tipo', label: 'Tipo', field: 'tipo', align: 'left' },
    { name: 'descripcion', label: 'Descripción', field: 'descripcion', align: 'left' },
    { name: 'estado', label: 'Estado', field: 'estado', align: 'left' },
    { name: 'respuesta', label: 'Respuesta', field: 'respuesta', align: 'left' },
    { name: 'fechaRegistro', label: 'Fecha', field: 'fechaRegistro', align: 'left', format: (v) => new Date(v).toLocaleDateString('es-CO') },
  ]
  if (esAdmin.value) {
    base.splice(1, 0, { name: 'solicitante', label: 'Solicitante', field: (r) => nombreCompleto(r.usuario), align: 'left' })
    base.push({ name: 'acciones', label: 'Acciones', field: '', align: 'left' })
  }
  return base
})

function nombreCompleto(usuario) {
  if (!usuario) return '—'
  return [usuario.nombres, usuario.apellidos].filter(Boolean).join(' ') || usuario.correo || '—'
}

function colorTipo(tipo) {
  return { Petición: 'info', Queja: 'warning', Reclamo: 'negative' }[tipo] || 'grey-7'
}

function colorEstado(estado) {
  return { Abierta: 'warning', 'En revisión': 'info', Resuelta: 'positive', Cerrada: 'grey-7' }[estado] || 'grey-7'
}

async function cargar() {
  cargando.value = true
  try {
    const data = await get('/inconformidades')
    filas.value = data.data || []
  } catch (e) {
    notificarError(e, 'No se pudieron cargar las PQR')
  } finally {
    cargando.value = false
  }
}

function abrirNueva() {
  Object.assign(formNueva, { tipo: 'Petición', categoria: '', descripcion: '' })
  dialogoNueva.value = true
}

async function crear() {
  guardando.value = true
  try {
    await post('/inconformidades', {
      tipo: formNueva.tipo,
      categoria: formNueva.categoria || undefined,
      descripcion: formNueva.descripcion,
    })
    notificarOk('PQR registrada')
    dialogoNueva.value = false
    await cargar()
  } catch (e) {
    notificarError(e, 'No se pudo registrar la PQR')
  } finally {
    guardando.value = false
  }
}

function abrirGestion(fila) {
  pqrSel.value = fila
  const siguientes = TRANSICIONES_PQR[fila.estado] || []
  Object.assign(formGestion, { estado: siguientes[0] || '', respuesta: fila.respuesta || '' })
  dialogoGestion.value = true
}

async function gestionar() {
  guardando.value = true
  try {
    await put(`/inconformidades/${pqrSel.value._id}`, {
      estado: formGestion.estado,
      respuesta: formGestion.respuesta || undefined,
    })
    notificarOk('PQR actualizada')
    dialogoGestion.value = false
    await cargar()
  } catch (e) {
    notificarError(e, 'No se pudo actualizar la PQR')
  } finally {
    guardando.value = false
  }
}

async function eliminar(fila) {
  const ok = await confirmar({
    titulo: 'Eliminar PQR',
    texto: 'Esta acción no se puede deshacer.',
    confirmar: 'Eliminar',
    color: 'negative',
  })
  if (!ok) return
  try {
    await del(`/inconformidades/${fila._id}`)
    notificarOk('PQR eliminada')
    await cargar()
  } catch (e) {
    notificarError(e, 'No se pudo eliminar la PQR')
  }
}

onMounted(cargar)
</script>
