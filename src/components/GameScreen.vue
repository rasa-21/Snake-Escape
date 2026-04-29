

<template>
  <section class="screen game-screen">
    <header class="hud">
      <div class="hud-left">
        <div class="hud-title">Snake Escape</div>
        <div class="hud-subtitle">Уровень {{ currentLevel }} / {{ MAX_LEVEL }}</div>
      </div>

      <div class="hud-center">
        <div class="hud-pill">{{ rows }} × {{ cols }}</div>
        <div class="hud-pill">🦶 {{ moveCount }}</div>
        <div class="hud-info">{{ hudInfo }}</div>
      </div>

      <div class="hud-right">
        <button class="ghost-btn" @click="$emit('go-home')">Домой</button>
        <button class="ghost-btn" @click="restart">Повторить</button>
        <button
  class="ghost-btn hint-btn"
  :disabled="hintUsed || game.gameWon"
  @click="useHint"
>
  {{ hintUsed ? 'Подсказка использована' : '💡 Подсказка' }}
</button>
      </div>
    </header>

<div class="timer-bar-wrap">
  <div
    class="timer-bar"
    :style="{
      width: timeLimit > 0 ? (timeLeft / timeLimit * 100) + '%' : '100%'
    }"
    :class="{
      'timer-bar--warning': timeLeft / timeLimit < 0.4,
      'timer-bar--danger':  timeLeft / timeLimit < 0.2
    }"
    />
</div>

<div class="board-wrap" ref="boardWrapRef">
      <canvas ref="canvasRef" />

      <div v-if="overlayVisible" class="level-overlay">
        <div class="overlay-card">
          <div class="overlay-title">{{ overlayTitle }}</div>
          <div class="overlay-desc">{{ overlayDesc }}</div>
          <div class="overlay-actions">
            <button class="primary-btn" @click="nextLevel">{{ nextBtnText }}</button>
            <button class="secondary-btn" @click="$emit('go-home')">На главную</button>
          </div>
        </div>
      </div>
    </div>
  </section>
</template>

<script setup>

import { timeLimitForLevel } from '../useProgress.js'
import { ref, onMounted, onUnmounted } from 'vue'
import {
  buildLevel,
  sizeForLevel,
  fitCellSize,
  canExit,
  drawGrid,
  drawSnake,
  startEscape,
  triggerError,
  findSnakeByCell,
  isAnySnakeMoving,
  cellFromMouseEvent
} from '../gameEngine.js'

const MAX_LEVEL = 100

const props = defineProps({
  currentLevel: { type: Number, required: true },
  unlockedLevel: { type: Number, required: true }
})

const emit = defineEmits(['go-home', 'level-complete', 'unlock'])

// --- refs для шаблона ---
const canvasRef = ref(null)
const rows = ref(0)
const cols = ref(0)
const hudInfo = ref('Найди змею, которую можно выпустить первой.')
const overlayVisible = ref(false)
const overlayTitle = ref('')
const overlayDesc = ref('')
const nextBtnText = ref('Следующий уровень')
const hintUsed = ref(false)
const moveCount = ref(0)
let levelStartTime = 0
const timeLeft = ref(0)
const timeLimit = ref(0)
const boardWrapRef = ref(null)

// --- внутреннее состояние игры ---
const game = {
  currentLevel: props.currentLevel,
  unlockedLevel: props.unlockedLevel,
  rows: 0,
  cols: 0,
  cell: 24,
  grid: [],
  snakes: [],
  gameWon: false,
  hoverSnakeId: -1,
  running: false,
  lastFrame: 0,
  hintSnakeId: -1,
  canvasPad: 0,
}

let ctx = null
let rafId = null

// --- canvas ---
function resizeCanvas() {
  const canvas = canvasRef.value
  const wrap = boardWrapRef.value
  if (!canvas || !wrap || !game.rows || !game.cols) return

  const wrapW = wrap.clientWidth
  const wrapH = wrap.clientHeight

  const byWidth  = Math.floor(wrapW / game.cols)
  const byHeight = Math.floor(wrapH / game.rows)
  game.cell = Math.max(8, Math.min(44, byWidth, byHeight))

  const pad = Math.ceil(game.cell * 0.2)  // отступ под свечение и язык
game.canvasPad = pad

canvas.width  = game.cols * game.cell + pad * 2
canvas.height = game.rows * game.cell + pad * 2
canvas.style.width  = `${canvas.width}px`
canvas.style.height = `${canvas.height}px`
}

// --- рендер ---
function draw() {
  const canvas = canvasRef.value
  if (!canvas) return
  ctx.clearRect(0, 0, canvas.width, canvas.height)
  drawGrid(ctx, game)
  game.snakes.forEach(snake => drawSnake(ctx, snake, game))
  if (game.gameWon) {
    ctx.save()
    ctx.fillStyle = 'rgba(0,0,0,0.14)'
    ctx.fillRect(0, 0, canvas.width, canvas.height)
    ctx.restore()
  }
}

// --- game loop ---
function update(deltaMs) {
  let anyMoving = false

  // Обновляем таймер
if (!game.gameWon) {
  const elapsed = (performance.now() - levelStartTime) / 1000
  timeLeft.value = Math.max(0, timeLimit.value - elapsed)

  if (timeLeft.value === 0) {
    onLevelFailed()
    return
  }
}


  // for (const snake of game.snakes) {
  //   if (snake.errorFrames > 0) snake.errorFrames--
  //   if (!snake.isEscaping) continue

  //   anyMoving = true
  //   snake.moveProgress += deltaMs * 0.012

  //   if (snake.moveProgress >= 1) {
  //     snake.moveProgress = 0

  //     const head = snake.cells[snake.cells.length - 1]
  //     const nextR = head.r + snake.dr
  //     const nextC = head.c + snake.dc

  //     if (nextR >= 0 && nextR < game.rows && nextC >= 0 && nextC < game.cols) {
  //       snake.cells.push({ r: nextR, c: nextC })
  //       game.grid[nextR][nextC] = snake.id
  //     }

  //     const tail = snake.cells.shift()
  //     if (tail && game.grid[tail.r][tail.c] === snake.id) {
  //       game.grid[tail.r][tail.c] = -1
  //     }

  //     if (snake.cells.length === 0) {
  //       snake.isEscaping = false
  //     }
  //   }
  // }

  for (const snake of game.snakes) {
  if (snake.errorFrames > 0) snake.errorFrames--
  if (!snake.isEscaping) continue

  anyMoving = true
  snake.moveProgress += deltaMs * 0.04  // быстрее чем 0.012

  // Один шаг может перекрыть несколько клеток за кадр — обрабатываем все
  if (snake.moveProgress >= 1) {
    snake.moveProgress -= 1  // переносим остаток, не сбрасываем в 0

    const head = snake.cells[snake.cells.length - 1]
    const nextR = head.r + snake.dr
    const nextC = head.c + snake.dc

    if (nextR >= 0 && nextR < game.rows && nextC >= 0 && nextC < game.cols) {
      snake.cells.push({ r: nextR, c: nextC })
      game.grid[nextR][nextC] = snake.id
    }

    const tail = snake.cells.shift()
    if (tail && game.grid[tail.r][tail.c] === snake.id) {
      game.grid[tail.r][tail.c] = -1
    }

    if (snake.cells.length === 0) {
      snake.isEscaping = false
      break
    }
  }
}




  if (!game.gameWon && game.snakes.every(s => s.cells.length === 0)) {
    onLevelComplete()
  }

  hudInfo.value = anyMoving
    ? 'Змея ползёт к выходу…'
    : game.gameWon
      ? 'Уровень очищен.'
      : 'Кликни по змее, если её путь к краю свободен.'

  draw()
}

function loop(now) {
  if (game.running) {
    const delta = Math.min(32, now - game.lastFrame)
    game.lastFrame = now
    update(delta)
  } else if (game.rows && game.cols) {
    draw()
  }
  rafId = requestAnimationFrame(loop)
}

// --- загрузка уровня ---
function startLevel(level) {
  const generated = buildLevel(level)
  game.currentLevel = level
  game.rows = generated.rows
  game.cols = generated.cols
  game.cell = generated.cell
  game.grid = generated.grid
  game.snakes = generated.snakes
  game.gameWon = false
  game.hoverSnakeId = -1
  game.lastFrame = performance.now()
  game.running = true

  rows.value = game.rows
  cols.value = game.cols
  overlayVisible.value = false
  hintUsed.value = false
  game.hintSnakeId = -1
  moveCount.value = 0
levelStartTime = performance.now()
timeLimit.value = timeLimitForLevel(props.currentLevel)
timeLeft.value = timeLimit.value

  resizeCanvas()
  draw()
}

function restart() {
  startLevel(game.currentLevel)
}

function useHint() {
  if (hintUsed.value || game.gameWon) return

  // Ищем первую змею которую можно выпустить прямо сейчас
  const candidate = game.snakes.find(snake =>
    !snake.isEscaping &&
    snake.cells.length > 0 &&
    canExit(snake, game.grid, snake.dr, snake.dc, game.rows, game.cols)
  )

  if (!candidate) return

  hintUsed.value = true
  game.hintSnakeId = candidate.id

  // Убираем подсветку через 2 секунды
  setTimeout(() => {
    game.hintSnakeId = -1
  }, 2000)
}

// --- победа ---
function onLevelComplete() {
  if (game.gameWon) return
  game.gameWon = true

  const nextUnlocked = Math.min(MAX_LEVEL, game.currentLevel + 1)
  emit('level-complete', nextUnlocked)
  const timeSeconds = (performance.now() - levelStartTime) / 1000
emit('save-result', {
  level: game.currentLevel,
  time: timeSeconds,
  moves: moveCount.value,
    snakeCount: game.snakes.length

})

  if (game.currentLevel >= MAX_LEVEL) {
    overlayTitle.value = 'Игра пройдена'
    overlayDesc.value = 'Ты очистил все 100 уровней. Можно начать заново или вернуться на главную.'
    nextBtnText.value = 'Начать заново'
  } else {
    overlayTitle.value = 'Уровень пройден'
    overlayDesc.value = `Открыт уровень ${nextUnlocked}. Поле станет ещё больше.`
    nextBtnText.value = 'Следующий уровень'
  }

  overlayVisible.value = true
}

function onLevelFailed() {
  if (game.gameWon) return
  game.gameWon = true // блокируем дальнейшие клики

  overlayTitle.value = 'Время вышло'
  overlayDesc.value = 'Не успел! Попробуй ещё раз или вернись позже.'
  nextBtnText.value = 'Попробовать снова'
  overlayVisible.value = true
}


function nextLevel() {
  if (overlayTitle.value === 'Время вышло') {
  restart()
  return
}
  if (game.currentLevel >= MAX_LEVEL) {
    emit('unlock', 1)
    emit('go-home')
    return
  }
  startLevel(game.currentLevel + 1)
}

// --- события мыши ---
function onMouseMove(e) {
  if (!game.snakes.length) return
  const { r, c } = cellFromMouseEvent(e, canvasRef.value, game)
  const id = findSnakeByCell(r, c, game)
  game.hoverSnakeId = id >= 0 ? id : -1
  draw()
}

function onMouseLeave() {
  game.hoverSnakeId = -1
  draw()
}

function onMouseDown(e) {
  if (!game.snakes.length || game.gameWon) return
  const { r, c } = cellFromMouseEvent(e, canvasRef.value, game)
  const id = findSnakeByCell(r, c, game)
  if (id < 0) return

  const snake = game.snakes[id]
  if (snake.isEscaping || isAnySnakeMoving(game)) return

  if (canExit(snake, game.grid, snake.dr, snake.dc, game.rows, game.cols)) {
    startEscape(snake)
      moveCount.value++
  } else {
      moveCount.value++
    triggerError(snake)
    
  }
}

function onResize() {
  if (game.rows && game.cols) {
    resizeCanvas()
    draw()
  }
}

// --- lifecycle ---
onMounted(() => {
  const canvas = canvasRef.value
  ctx = canvas.getContext('2d')

  canvas.addEventListener('mousemove', onMouseMove)
  canvas.addEventListener('mouseleave', onMouseLeave)
  canvas.addEventListener('mousedown', onMouseDown)
  window.addEventListener('resize', onResize)

  startLevel(props.currentLevel)
  rafId = requestAnimationFrame(loop)
})

onUnmounted(() => {
  const canvas = canvasRef.value
  if (canvas) {
    canvas.removeEventListener('mousemove', onMouseMove)
    canvas.removeEventListener('mouseleave', onMouseLeave)
    canvas.removeEventListener('mousedown', onMouseDown)
  }
  window.removeEventListener('resize', onResize)
  cancelAnimationFrame(rafId)
})
</script>