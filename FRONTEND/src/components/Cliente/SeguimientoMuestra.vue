<script setup>
/**
 * COMPONENTE REUTILIZABLE — /components/Cliente/SeguimientoMuestra.vue
 * Etapas de una muestra a partir de `etapaActual`. No consulta el backend.
 */
import { computed } from 'vue'

const props = defineProps({
  etapa: { type: String, default: '' },
  avance: { type: Number, default: null },
  cancelada: { type: Boolean, default: false },
})

const ETAPAS = [
  { nombre: 'Recepción', icono: 'inventory_2' },
  { nombre: 'Análisis', icono: 'science' },
  { nombre: 'Observaciones', icono: 'rate_review' },
  { nombre: 'Resultados', icono: 'insights' },
  { nombre: 'Validación', icono: 'verified' },
]

const indice = computed(() => {
  if (props.cancelada) return -1
  if (props.etapa === 'Finalizada') return ETAPAS.length
  if (props.etapa === 'Re-ensayo') return 3
  return ETAPAS.findIndex((e) => e.nombre === props.etapa)
})

function estadoPaso(i) {
  if (props.cancelada) return 'cancel'
  if (i < indice.value) return 'hecho'
  if (i === indice.value) return 'actual'
  return 'pendiente'
}

</script>

<template>
  <div class="seguimiento" :class="{ 'seguimiento--cancel': cancelada }">
    <div
      v-for="(e, i) in ETAPAS"
      :key="e.nombre"
      class="seguimiento__paso"
      :class="`seguimiento__paso--${estadoPaso(i)}`"
      :title="e.nombre"
      :aria-label="e.nombre"
    >
      <span class="seguimiento__linea seguimiento__linea--izq" />
      <span class="seguimiento__linea seguimiento__linea--der" />
      <span class="seguimiento__nodo">
        <q-icon :name="e.icono" size="16px" />
      </span>
      <span class="seguimiento__label">{{ e.nombre }}</span>
    </div>
  </div>
</template>

<style scoped>
.seguimiento {
  display: flex;
  align-items: flex-start;
  padding-top: 2px;
}

.seguimiento__paso {
  position: relative;
  flex: 1 1 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  min-width: 0;
  font-size: 11px;
  color: var(--ui-ink-soft);
  text-align: center;
}

/* Conector: mitad izquierda y derecha de cada nodo */
.seguimiento__linea {
  position: absolute;
  top: 17px;
  height: 2px;
  background: var(--ui-line);
}
.seguimiento__linea--izq { left: 0; right: 50%; }
.seguimiento__linea--der { left: 50%; right: 0; }
.seguimiento__paso:first-child .seguimiento__linea--izq { display: none; }
.seguimiento__paso:last-child .seguimiento__linea--der { display: none; }

.seguimiento__nodo {
  position: relative;
  z-index: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 34px;
  height: 34px;
  border-radius: 50%;
  background: var(--ui-surface);
  border: 2px solid var(--ui-line);
  color: var(--ui-ink-soft);
  transition: background 0.2s ease, border-color 0.2s ease, color 0.2s ease;
}

.seguimiento__label {
  display: block;
  max-width: 100%;
  line-height: 1.25;
  overflow: hidden;
  text-overflow: ellipsis;
}

/* Hecho */
.seguimiento__paso--hecho .seguimiento__linea--izq,
.seguimiento__paso--hecho .seguimiento__linea--der { background: var(--ui-green); }
.seguimiento__paso--hecho .seguimiento__nodo {
  background: var(--ui-green);
  border-color: var(--ui-green);
  color: #fff;
}
.seguimiento__paso--hecho .seguimiento__label { color: var(--ui-ink-soft); }

/* La línea que llega al paso actual también queda en verde */
.seguimiento__paso--actual .seguimiento__linea--izq { background: var(--ui-green); }
.seguimiento__paso--actual .seguimiento__nodo {
  background: var(--ui-surface);
  border-color: var(--ui-green);
  color: var(--ui-green);
  box-shadow: 0 0 0 4px var(--ui-green-soft);
}
.seguimiento__paso--actual .seguimiento__label {
  color: var(--ui-ink);
  font-weight: 700;
}

/* Cancelada */
.seguimiento--cancel .seguimiento__nodo { border-color: var(--ui-red-soft); color: var(--ui-red); }
.seguimiento--cancel .seguimiento__label { color: var(--ui-red); }
.seguimiento--cancel .seguimiento__linea { background: var(--ui-red-soft); }

/* Etiquetas: en móvil se reducen y permiten dos líneas */
@media (max-width: 599px) {
  .seguimiento__nodo { width: 28px; height: 28px; }
  .seguimiento__nodo .q-icon { font-size: 14px; }
  .seguimiento__linea { top: 14px; }
  .seguimiento__paso { font-size: 9.5px; gap: 6px; }
  .seguimiento__label { white-space: normal; line-height: 1.15; }
}
</style>
