<template>
  <!-- Campo de fecha y hora SIN <input type="datetime-local">: texto con máscara
       + calendario y reloj de Quasar (el navegador/Windows no aporta nada). -->
  <q-input
    :model-value="modelValue"
    :label="label"
    outlined
    dense
    mask="####-##-## ##:##"
    placeholder="AAAA-MM-DD HH:MM"
    inputmode="numeric"
    lazy-rules
    :rules="[reglaFechaHora]"
    @update:model-value="(v) => emit('update:modelValue', v)"
  >
    <template #append>
      <q-icon name="event" class="cursor-pointer" aria-label="Abrir calendario y reloj">
        <q-popup-proxy cover transition-show="scale" transition-hide="scale">
          <div class="fecha-hora-popup">
            <q-date
              :model-value="fecha || null"
              mask="YYYY-MM-DD"
              minimal
              @update:model-value="alElegirFecha"
            />
            <q-separator />
            <q-time
              :model-value="hora || '00:00'"
              mask="HH:mm"
              format24h
              now-btn
              @update:model-value="alElegirHora"
            />
          </div>
        </q-popup-proxy>
      </q-icon>
    </template>
  </q-input>
</template>

<script setup>
import { computed } from 'vue'
import { fechaHoraLocal } from '@/utils/formato'

const props = defineProps({
  modelValue: { type: String, default: '' },
  label: { type: String, default: 'Fecha y hora' },
  // Un campo opcional puede quedar vacío; uno obligatorio exige fecha y hora.
  requerido: { type: Boolean, default: false },
})
const emit = defineEmits(['update:modelValue'])

// modelValue tiene el formato "AAAA-MM-DD HH:MM".
const fecha = computed(() => String(props.modelValue || '').slice(0, 10))
const hora = computed(() => String(props.modelValue || '').slice(11, 16))

// Vacío = válido (salvo si es obligatorio). Con texto, exige el formato completo
// y una fecha real: evita "2026-13-45" o una hora a medio escribir.
const reglaFechaHora = (v) => {
  const texto = String(v || '').trim()
  if (!texto) return props.requerido ? 'Elige la fecha y la hora' : true
  if (!/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/.test(texto)) {
    return 'Completa la fecha y la hora (AAAA-MM-DD HH:MM)'
  }
  return !Number.isNaN(new Date(texto.replace(' ', 'T')).getTime()) || 'La fecha u hora no es válida'
}

function alElegirFecha(nuevaFecha) {
  emit('update:modelValue', `${nuevaFecha} ${hora.value || '00:00'}`)
}

function alElegirHora(nuevaHora) {
  // Si todavía no hay fecha se usa la de hoy (nunca 1970-01-01).
  const f = fecha.value || fechaHoraLocal().slice(0, 10)
  emit('update:modelValue', `${f} ${nuevaHora}`)
}
</script>

<style scoped>
.fecha-hora-popup {
  width: 296px;
}
</style>
