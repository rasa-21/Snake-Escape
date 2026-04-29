<template>
  <section class="screen home-screen">
    <div class="home-card">
      <div class="badge">Puzzle • 100 уровней</div>
      <h1>Snake Escape</h1>
      <p class="subtitle">
        Распутывай змей. С каждым уровнем поле становится больше, а порядок выхода — сложнее.
      </p>

      <div class="stats">
        <div class="stat">
          <span class="stat-label">Прогресс</span>
          <strong>Уровень {{ unlockedLevel }}</strong>
        </div>
        <div class="stat">
          <span class="stat-label">Открыто</span>
          <strong>{{ unlockedLevel }} / {{ MAX_LEVEL }}</strong>
        </div>
        <div class="stat">
          <span class="stat-label">Размер поля</span>
          <strong>{{ currentSize.rows }} × {{ currentSize.cols }}</strong>
        </div>
      </div>

      <div class="home-actions">
        <button class="primary-btn" @click="$emit('start', unlockedLevel)">
          {{ unlockedLevel > 1 ? `Продолжить с ${unlockedLevel}` : 'Начать игру' }}
        </button>
        <button v-if="false"  class="secondary-btn" @click="pickerOpen = !pickerOpen">
          Выбрать уровень
        </button>
      </div>

      <div v-if="pickerOpen" class="picker-panel">
        <label>Уровень 1–100</label>
        <div class="picker-row">
          <input
            v-model.number="pickedLevel"
            type="number"
            min="1"
            max="100"
            @keydown.enter="startPicked"
          />
          <button class="primary-btn small" @click="startPicked">Старт</button>
        </div>
      </div>

      <button class="secondary-btn" style="margin-top:12px; width:100%"
  @click="statsOpen = !statsOpen">
  {{ statsOpen ? 'Скрыть статистику' : 'Статистика уровней' }}
</button>

<div v-if="statsOpen" class="stats-panel">
  <div
    v-for="lvl in unlockedLevel"
    :key="lvl"
    class="stats-row"
    :class="{ 'stats-row--done': starsFor(lvl) > 0 }"
    @click="$emit('start', lvl)"
  >
    <span class="stats-row-level">Уровень {{ lvl }}</span>
    <span class="stats-row-stars" :class="`stars-${starsFor(lvl)}`">
      {{ starsLabel(starsFor(lvl)) }}
    </span>
    <span class="stats-row-time">{{ timeFor(lvl) ?? '—' }}</span>
  </div>
</div>

      <div class="hint">
        Кликни по змее, если перед ней свободный путь до края.
        Если путь заблокирован, змея не выйдет.
      </div>
    </div>
  </section>
</template>

<script setup>
import { ref, computed } from 'vue'
import { sizeForLevel } from '../gameEngine.js'

const MAX_LEVEL = 100

const props = defineProps({
  unlockedLevel: {
    type: Number,
    required: true
  },
  stats: {
    type: Object,
    default: () => ({})
  }
})

function starsFor(level) {
  return props.stats[level]?.stars ?? 0
}

function timeFor(level) {
  const t = props.stats[level]?.time
  if (!t) return null
  const m = Math.floor(t / 60)
  const s = t % 60
  return m > 0 ? `${m}м ${s}с` : `${s}с`
}

function starsLabel(n) {
  return '★'.repeat(n) + '☆'.repeat(3 - n)
}



const emit = defineEmits(['start'])

const pickerOpen = ref(false)
const pickedLevel = ref(props.unlockedLevel)
const statsOpen = ref(false)

const currentSize = computed(() => sizeForLevel(props.unlockedLevel))

function startPicked() {
  const level = Math.max(1, Math.min(MAX_LEVEL, Math.floor(pickedLevel.value) || 1))
  emit('start', level)
}
</script>