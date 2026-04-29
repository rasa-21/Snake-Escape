import { sizeForLevel } from './gameEngine.js'

const STORAGE_KEY = 'snake_escape_progress_v3'
const STATS_KEY = 'snake_escape_stats_v1'
const MAX_LEVEL = 100

// ── Прогресс (разблокированный уровень) ───────────────────────────────────────

export function loadUnlocked() {
  const raw = localStorage.getItem(STORAGE_KEY)
  if (!raw) return 1
  const parsed = Number(raw)
  if (!Number.isFinite(parsed)) return 1
  return Math.max(1, Math.min(MAX_LEVEL, Math.floor(parsed)))
}

export function saveUnlocked(level) {
  localStorage.setItem(STORAGE_KEY, String(level))
}

// ── Статистика уровней ────────────────────────────────────────────────────────

export function loadStats() {
  try {
    const raw = localStorage.getItem(STATS_KEY)
    if (!raw) return {}
    return JSON.parse(raw)
  } catch {
    return {}
  }
}

export function saveStats(stats) {
  localStorage.setItem(STATS_KEY, JSON.stringify(stats))
}

// ── Подсчёт звёзд ─────────────────────────────────────────────────────────────
// Пороги масштабируются с уровнем — на больших полях времени и ходов нужно больше

export function calcStars(level, timeSeconds, moves, snakeCount) {
  const idealTime = Math.round(20 + level * 2.5)

  // Звёзды по ходам — snakeCount это минимум (0 ошибок)
  const moveStars = moves <= snakeCount ? 3
    : moves <= Math.round(snakeCount * 1.1) ? 2
    : moves <= Math.round(snakeCount * 1.2) ? 1
    : 0

  // Звёзды по времени
  const timeStars = timeSeconds <= idealTime ? 3
    : timeSeconds <= idealTime * 2 ? 2
    : timeSeconds <= idealTime * 4 ? 1
    : 0

  return Math.max(moveStars, timeStars)
}
// ── Обновление записи уровня (сохраняем только лучший результат) ──────────────

export function updateLevelResult(stats, level, timeSeconds, moves, snakeCount) {
  const stars = calcStars(level, timeSeconds, moves, snakeCount)
  const existing = stats[level]

  // Обновляем только если результат лучше
  if (!existing || stars > existing.stars ||
     (stars === existing.stars && timeSeconds < existing.time)) {
    return {
      ...stats,
      [level]: { stars, time: Math.round(timeSeconds), moves }
    }
  }

  return stats
}


// timer

export function timeLimitForLevel(level) {
  const { rows, cols } = sizeForLevel(level)
  const cells = rows * cols
  // ~1.8 секунды на клетку для маленьких полей, меньше для больших
  // Минимум 30 секунд, максимум 3 минуты
  return Math.min(300, Math.max(30, Math.round(cells * 1.2)))
}