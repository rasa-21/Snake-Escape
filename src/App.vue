<template>
  <main class="app">
    <HomeScreen
      v-if="screen === 'home'"
      :unlocked-level="unlockedLevel"
      :stats="stats"
      @start="handleStart"
    />
    <GameScreen
      v-if="screen === 'game'"
      :current-level="currentLevel"
      :unlocked-level="unlockedLevel"
      @go-home="handleGoHome"
      @level-complete="handleLevelComplete"
      @unlock="handleUnlock"
      @save-result="handleSaveResult"
    />
  </main>
</template>

<!-- <script setup>
import { ref } from 'vue'
import HomeScreen from './components/HomeScreen.vue'
import GameScreen from './components/GameScreen.vue'

const MAX_LEVEL = 100
const STORAGE_KEY = 'snake_escape_progress_v3'

const screen = ref('home')
const currentLevel = ref(1)
const unlockedLevel = ref(loadProgress())

function loadProgress() {
  const raw = localStorage.getItem(STORAGE_KEY)
  if (!raw) return 1
  const parsed = Number(raw)
  if (!Number.isFinite(parsed)) return 1
  return Math.max(1, Math.min(MAX_LEVEL, Math.floor(parsed)))
}

function saveProgress(level) {
  localStorage.setItem(STORAGE_KEY, String(level))
}

function handleStart(level) {
  currentLevel.value = level
  screen.value = 'game'
}

function handleGoHome() {
  screen.value = 'home'
}

function handleLevelComplete(nextUnlocked) {
  if (nextUnlocked > unlockedLevel.value) {
    unlockedLevel.value = nextUnlocked
    saveProgress(nextUnlocked)
  }
}

function handleUnlock(level) {
  unlockedLevel.value = level
  saveProgress(level)
}
</script> -->


<script setup>
import { ref } from 'vue'
import HomeScreen from './components/HomeScreen.vue'
import GameScreen from './components/GameScreen.vue'
import { loadUnlocked, saveUnlocked, loadStats, saveStats, updateLevelResult } from './useProgress.js'

const MAX_LEVEL = 100

const screen = ref('home')
const currentLevel = ref(1)
const unlockedLevel = ref(loadUnlocked())
const stats = ref(loadStats())

function handleStart(level) {
  currentLevel.value = level
  screen.value = 'game'
}

function handleGoHome() {
  screen.value = 'home'
}

function handleLevelComplete(nextUnlocked) {
  if (nextUnlocked > unlockedLevel.value) {
    unlockedLevel.value = nextUnlocked
    saveUnlocked(nextUnlocked)
  }
}

function handleUnlock(level) {
  unlockedLevel.value = level
  saveUnlocked(level)
}

// Новое — сохраняем результат уровня
function handleSaveResult({ level, time, moves, snakeCount }) {
  const updated = updateLevelResult(stats.value, level, time, moves, snakeCount)
  stats.value = updated
  saveStats(updated)
}
</script>



<style>
@import './assets/styles.css';
</style>