<script setup>
/**
 * COMPONENTE REUTILIZABLE — /components/UI/EstadoBadge.vue
 * Única fuente de color y etiqueta para los estados del sistema.
 * No conoce rutas ni backend: recibe `tipo` y `estado` por props.
 */
import { computed } from 'vue'

const props = defineProps({
  estado: { type: String, default: '' },
  tipo: { type: String, default: 'solicitud' },
})

const TONOS = {
  solicitud: {
    'Pre-solicitud': 'neutral',
    Cotizada: 'info',
    'Pendiente de pago': 'warn',
    Pagada: 'ok',
    'En proceso': 'info',
    Finalizada: 'ok',
    Cancelada: 'bad',
    'No aceptada': 'bad',
  },
  cotizacion: { Enviada: 'info', Aceptada: 'ok', 'No aceptada': 'bad' },
  pago: { 'Pendiente de verificación': 'warn', Pagado: 'ok', Rechazado: 'bad' },
  muestra: { Recibida: 'info', Aceptada: 'ok', 'En observación': 'warn', Rechazada: 'bad' },
  informe: { 'En revisión': 'warn', Aprobado: 'ok' },
}

const tono = computed(() => TONOS[props.tipo]?.[props.estado] || 'neutral')
</script>

<template>
  <span class="estado" :class="`estado--${tono}`">
    <span class="estado__punto" />
    {{ estado || '—' }}
  </span>
</template>

<style scoped>
.estado {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 3px 9px;
  border-radius: 999px;
  font-size: 11.5px;
  font-weight: 600;
  white-space: nowrap;
}
.estado__punto { width: 6px; height: 6px; border-radius: 50%; background: currentColor; }
.estado--ok { background: var(--ui-green-soft); color: #226d00; }
.estado--warn { background: var(--ui-amber-soft); color: var(--ui-amber); }
.estado--bad { background: var(--ui-red-soft); color: var(--ui-red); }
.estado--info { background: #eef2f6; color: #3d556b; }
.estado--neutral { background: #f1f4f7; color: var(--ui-ink-soft); }
</style>
