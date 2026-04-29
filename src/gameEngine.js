const ITERATION_MULTIPLIER = 30
const MAX_BUILD_ATTEMPTS = 1200

// ─── Размер поля ───────────────────────────────────────────────────────────────

export function sizeForLevel(level) {
  if (level <= 8) {
    const t = (level - 1) / 7
    return {
      rows: Math.round(5 + t * (11 - 5)),
      cols: Math.round(6 + t * (9 - 6))
    }
  }
  if (level <= 20) {
    const t = (level - 8) / 12
    return {
      rows: Math.round(11 + t * (19 - 11)),
      cols: Math.round(9 + t * (23 - 9))
    }
  }
  const t = (level - 20) / 80
  return {
    rows: Math.round(19 + t * (33 - 19)),
    cols: Math.round(23 + t * (41 - 23))
  }
}

export function fitCellSize(rows, cols) {
  const availableWidth = Math.max(320, window.innerWidth - 48)
  const availableHeight = Math.max(240, window.innerHeight - 150)
  const byWidth = Math.floor(availableWidth / cols)
  const byHeight = Math.floor(availableHeight / rows)
  return Math.max(10, Math.min(44, byWidth, byHeight))
}

// ─── Генерация уровня ──────────────────────────────────────────────────────────

function shuffle(arr) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]]
  }
  return arr
}


const DIRS = [
  [0, 1],
  [0, -1],
  [1, 0],
  [-1, 0]
]

function swapPath(path, posMap, i, j) {
  const a = path[i]
  const b = path[j]
  path[i] = b
  path[j] = a
  posMap[b[0]][b[1]] = i
  posMap[a[0]][a[1]] = j
}

function reverseRange(path, posMap, left, right) {
  while (left < right) {
    swapPath(path, posMap, left, right)
    left++
    right--
  }
}

export function generateHamiltonian(rows, cols) {
  const path = []

  for (let r = 0; r < rows; r++) {
    if (r % 2 === 0) {
      for (let c = 0; c < cols; c++) path.push([r, c])
    } else {
      for (let c = cols - 1; c >= 0; c--) path.push([r, c])
    }
  }

  const n = path.length
  const posMap = Array.from({ length: rows }, () => new Int32Array(cols))

  for (let i = 0; i < n; i++) {
    const [r, c] = path[i]
    posMap[r][c] = i
  }

  const iterations = Math.max(1, rows * cols * ITERATION_MULTIPLIER)

  for (let k = 0; k < iterations; k++) {
    const useHead = Math.random() < 0.5
    const endIndex = useHead ? n - 1 : 0
    const [er, ec] = path[endIndex]

    const neighbors = []
    for (const [dr, dc] of DIRS) {
      const nr = er + dr
      const nc = ec + dc
      if (nr >= 0 && nr < rows && nc >= 0 && nc < cols) {
        neighbors.push([nr, nc])
      }
    }

    if (neighbors.length === 0) continue

    const [tr, tc] = neighbors[(Math.random() * neighbors.length) | 0]
    const targetIndex = posMap[tr][tc]

    if (targetIndex === endIndex || Math.abs(targetIndex - endIndex) === 1) {
      continue
    }

    if (useHead) {
      reverseRange(path, posMap, targetIndex + 1, n - 1)
    } else {
      reverseRange(path, posMap, 0, targetIndex - 1)
    }
  }

  return path
}

export function canExit(snake, currentGrid, dr, dc, rows, cols) {
  const head = snake.cells[snake.cells.length - 1]
  let r = head.r + dr
  let c = head.c + dc

  if (r < 0 || r >= rows || c < 0 || c >= cols) {
    return true
  }

  if (currentGrid[r][c] === snake.id) {
    return false
  }

  while (r >= 0 && r < rows && c >= 0 && c < cols) {
    const occ = currentGrid[r][c]
    if (occ !== -1 && occ !== snake.id) {
      return false
    }
    r += dr
    c += dc
  }

  return true
}




function snakeLengthRange(level) {
  if (level < 12) return [2, 8]
  if (level < 32) return [2, 20]
  if (level < 60) return [3, 24]
  return [4, 32]
}

// ==============================================================

export function buildLevel(level) {
  const { rows, cols } = sizeForLevel(level)
  const [minLen, maxLen] = snakeLengthRange(level)

  for (let attempt = 0; attempt < MAX_BUILD_ATTEMPTS; attempt++) {
    const path = generateHamiltonian(rows, cols)
    const grid = Array.from({ length: rows }, () => Array(cols).fill(-1))
    const snakes = []

    let index = 0
    while (index < path.length) {
      let len = minLen + Math.floor(Math.random() * (maxLen - minLen + 1))
      const remaining = path.length - index
      if (remaining <= maxLen + 1) len = remaining
      if (index + len > path.length) len = path.length - index

      const cells = path.slice(index, index + len).map(([r, c]) => ({ r, c }))
      const id = snakes.length
      cells.forEach(cell => {
        grid[cell.r][cell.c] = id
      })

      snakes.push({
        id,
        cells,
        dr: 0,
        dc: 0,
        color: `hsl(${Math.floor(Math.random() * 360)}, 75%, 60%)`,
        isEscaping: false,
        moveProgress: 0,
        errorFrames: 0
      })

      index += len
    }

    const workingGrid = grid.map(row => row.slice())
    const remainingSnakes = snakes.slice()
    let solvable = true

    while (remainingSnakes.length > 0) {
      let found = false

      for (let i = 0; i < remainingSnakes.length; i++) {
        const snake = remainingSnakes[i]
        const head = snake.cells[snake.cells.length - 1]
        const neck = snake.cells[snake.cells.length - 2] || snake.cells[snake.cells.length - 1]
        const naturalDir = [head.r - neck.r, head.c - neck.c]

        const dirs = shuffle([[0, 1], [0, -1], [1, 0], [-1, 0]]).sort((a, b) => {
          const aMatch = a[0] === naturalDir[0] && a[1] === naturalDir[1] ? -1 : 0
          const bMatch = b[0] === naturalDir[0] && b[1] === naturalDir[1] ? -1 : 0
          return bMatch - aMatch
        })

        for (const [dr, dc] of dirs) {
          if (canExit(snake, workingGrid, dr, dc, rows, cols)) {
            snake.dr = dr
            snake.dc = dc
            snake.cells.forEach(cell => {
              workingGrid[cell.r][cell.c] = -1
            })
            remainingSnakes.splice(i, 1)
            found = true
            break
          }
        }

        if (found) break
      }

      if (!found) {
        solvable = false
        break
      }
    }

    if (solvable) {
      return { rows, cols, cell: fitCellSize(rows, cols), grid, snakes }
    }
  }

  // Фолбек — если не решилось за все попытки,
  // берём последний сгенерированный вариант и назначаем направления принудительно
  console.warn(`Уровень ${level}: не решился за ${MAX_BUILD_ATTEMPTS} попыток, применяем фолбек`)
  const path = generateHamiltonian(rows, cols)
  const grid = Array.from({ length: rows }, () => Array(cols).fill(-1))
  const snakes = []
  const fallbackMax = Math.min(8, minLen + 3)

  let index = 0
  while (index < path.length) {
    let len = minLen + Math.floor(Math.random() * (fallbackMax - minLen + 1))
    if (index + len > path.length) len = path.length - index
    const cells = path.slice(index, index + len).map(([r, c]) => ({ r, c }))
    const id = snakes.length
    cells.forEach(cell => { grid[cell.r][cell.c] = id })

    // Направление — от предпоследней к последней клетке головы
    const tail = cells[cells.length - 1]
    const prev = cells[cells.length - 2] || cells[cells.length - 1]
    const dr = Math.sign(tail.r - prev.r)
    const dc = Math.sign(tail.c - prev.c)

    snakes.push({
      id, cells,
      dr: dr || 1, dc: dr ? 0 : dc,
      color: `hsl(${Math.floor(Math.random() * 360)}, 75%, 60%)`,
      isEscaping: false, moveProgress: 0, errorFrames: 0
    })
    index += len
  }

  return { rows, cols, cell: fitCellSize(rows, cols), grid, snakes }




}

// ─── Вспомогательные функции ───────────────────────────────────────────────────

export function findSnakeByCell(r, c, game) {
  if (!game.grid[r]) return -1
  return game.grid[r][c] ?? -1
}

export function isAnySnakeMoving(game) {
  return game.snakes.some(snake => snake.isEscaping)
}

export function startEscape(snake) {
  snake.isEscaping = true
  snake.moveProgress = 0
}

export function triggerError(snake) {
  snake.errorFrames = 14
}

export function cellFromMouseEvent(event, canvas, game) {
  const rect = canvas.getBoundingClientRect()
  const x = (event.clientX - rect.left) * (canvas.width / rect.width)
  const y = (event.clientY - rect.top) * (canvas.height / rect.height)
  const c = Math.floor(x / game.cell)
  const r = Math.floor(y / game.cell)
  return { r, c }
}

// ─── Рендер ────────────────────────────────────────────────────────────────────

export function drawGrid(ctx, game) {
  ctx.save()
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.14)'
  ctx.lineWidth = 1

  for (let c = 1; c < game.cols; c++) {
    ctx.beginPath()
    ctx.moveTo(c * game.cell, 0)
    ctx.lineTo(c * game.cell, game.rows * game.cell)
    ctx.stroke()
  }

  for (let r = 1; r < game.rows; r++) {
    ctx.beginPath()
    ctx.moveTo(0, r * game.cell)
    ctx.lineTo(game.cols * game.cell, r * game.cell)
    ctx.stroke()
  }

  ctx.restore()
}

// Вспомогательная — парсим hsl строку в компоненты
function parseHsl(hslStr) {
  const m = hslStr.match(/hsl\((\d+),\s*([\d.]+)%,\s*([\d.]+)%\)/)
  if (!m) return { h: 0, s: 75, l: 60 }
  return { h: +m[1], s: +m[2], l: +m[3] }
}




export function drawSnake(ctx, snake, game) {
  if (!snake.cells.length) return

  const isHover = snake.id === game.hoverSnakeId && !snake.isEscaping
  const cell = game.cell

  // Плавное смещение всего тела на moveProgress долю клетки
const t = snake.isEscaping ? snake.moveProgress : 0
const shiftX = t * snake.dc * cell
const shiftY = t * snake.dr * cell
  const shake  = snake.errorFrames > 0 ? Math.sin(snake.errorFrames * 1.4) * 2.5 : 0

  // Координаты центра сегмента
  const px = (seg) => seg.c * cell + cell / 2 + shiftX + shake
  const py = (seg) => seg.r * cell + cell / 2 + shiftY

  const n = snake.cells.length
  const { h, s, l } = parseHsl(snake.color)

  // Базовая толщина тела — чуть меньше клетки
  const bodyR = cell * (isHover ? 0.36 : 0.32)

  ctx.save()

  // ── 1. ТЕНЬ / СВЕЧЕНИЕ ────────────────────────────────────────────────────
 const isHint = snake.id === game.hintSnakeId
const glowIntensity = isHint
  ? 0.6 + Math.sin(Date.now() * 0.008) * 0.4   // пульсация
  : 1.0

if (isHover || isHint) {
  ctx.shadowColor = snake.color
  ctx.shadowBlur = cell * 0.8 * glowIntensity
}

  // ── 2. ТЕЛО — плавный путь через quadraticCurveTo ─────────────────────────
  // Строим массив точек для плавной кривой
  // const pts = snake.cells.map(seg => ({ x: px(seg), y: py(seg) }))
const pts = snake.cells.map((seg, i) => {
  // Хвост (i === 0) плавно исчезает — смещаем его в сторону следующего сегмента
  if (i === 0 && snake.isEscaping && snake.cells.length > 1) {
    const next = snake.cells[1]
    const tailDx = (next.c - seg.c) * cell * t
    const tailDy = (next.r - seg.r) * cell * t
    return {
      x: px(seg) + tailDx,
      y: py(seg) + tailDy
    }
  }
  return { x: px(seg), y: py(seg) }
})





  // Рисуем тело как одну широкую линию с round caps
  // Сначала — тёмный контур (имитация объёма)
  ctx.beginPath()
  ctx.moveTo(pts[0].x, pts[0].y)
  for (let i = 1; i < pts.length - 1; i++) {
    const mx = (pts[i].x + pts[i + 1].x) / 2
    const my = (pts[i].y + pts[i + 1].y) / 2
    ctx.quadraticCurveTo(pts[i].x, pts[i].y, mx, my)
  }
  ctx.lineTo(pts[pts.length - 1].x, pts[pts.length - 1].y)

  ctx.strokeStyle = `hsl(${h}, ${s}%, ${Math.max(l - 18, 10)}%)`
  ctx.lineWidth = bodyR * 2 + 2
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  ctx.stroke()

  // Основной цвет тела
  ctx.beginPath()
  ctx.moveTo(pts[0].x, pts[0].y)
  for (let i = 1; i < pts.length - 1; i++) {
    const mx = (pts[i].x + pts[i + 1].x) / 2
    const my = (pts[i].y + pts[i + 1].y) / 2
    ctx.quadraticCurveTo(pts[i].x, pts[i].y, mx, my)
  }
  ctx.lineTo(pts[pts.length - 1].x, pts[pts.length - 1].y)

  ctx.strokeStyle = snake.color
  ctx.lineWidth = bodyR * 2
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  ctx.stroke()

  // Блик сверху — тонкая светлая линия
  ctx.beginPath()
  ctx.moveTo(pts[0].x, pts[0].y)
  for (let i = 1; i < pts.length - 1; i++) {
    const mx = (pts[i].x + pts[i + 1].x) / 2
    const my = (pts[i].y + pts[i + 1].y) / 2
    ctx.quadraticCurveTo(pts[i].x, pts[i].y, mx, my)
  }
  ctx.lineTo(pts[pts.length - 1].x, pts[pts.length - 1].y)

  ctx.strokeStyle = `hsla(${h}, 80%, ${Math.min(l + 36, 95)}%, 0.35)`
  ctx.lineWidth = bodyR * 0.55
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  ctx.stroke()


  // ── 4. ГОЛОВА ─────────────────────────────────────────────────────────────
  ctx.shadowBlur = 0

  const head = pts[pts.length - 1]
  const neck = pts[pts.length - 2] || pts[pts.length - 1]

  // Направление головы — от шеи к голове
  const hdx = head.x - neck.x
  const hdy = head.y - neck.y
const headAngle = (snake.dr !== 0 || snake.dc !== 0)
  ? Math.atan2(snake.dr, snake.dc)
  : Math.atan2(hdy, hdx)
  ctx.save()
  ctx.translate(head.x, head.y)
  ctx.rotate(headAngle)

  const hr = bodyR * 1.18  // голова немного крупнее тела

  // Тёмный контур головы
  ctx.fillStyle = `hsl(${h}, ${s}%, ${Math.max(l - 18, 10)}%)`
  ctx.beginPath()
  ctx.ellipse(hr * 0.15, 0, hr * 1.1 + 1, hr * 1.0 + 1, 0, 0, Math.PI * 2)
  ctx.fill()

  // Основной цвет головы
  ctx.fillStyle = `hsl(${h}, ${s}%, ${Math.min(l + 8, 85)}%)`
  ctx.beginPath()
  ctx.ellipse(hr * 0.15, 0, hr * 1.1, hr * 1.0, 0, 0, Math.PI * 2)
  ctx.fill()

  // Блик на голове
  ctx.fillStyle = `hsla(${h}, 70%, ${Math.min(l + 40, 96)}%, 0.45)`
  ctx.beginPath()
  ctx.ellipse(hr * 0.1, -hr * 0.28, hr * 0.55, hr * 0.28, -0.3, 0, Math.PI * 2)
  ctx.fill()

  // ── 5. ГЛАЗА ──────────────────────────────────────────────────────────────
  const eyeDist  = hr * 0.55   // расстояние глаз от центра
  const eyeFwd   = hr * 0.45   // насколько вперёд
  const eyeR     = Math.max(hr * 0.22, 2)
  const pupilR   = eyeR * 0.52

  // Белки
  ctx.fillStyle = '#f0f0e8'
  ctx.beginPath()
  ctx.arc(eyeFwd,  -eyeDist, eyeR, 0, Math.PI * 2)
  ctx.arc(eyeFwd,   eyeDist, eyeR, 0, Math.PI * 2)
  ctx.fill()

  // Зрачки (вертикальный щелевидный зрачок)
  ctx.fillStyle = '#111'
  for (const ey of [-eyeDist, eyeDist]) {
    ctx.save()
    ctx.translate(eyeFwd, ey)
    ctx.beginPath()
    ctx.ellipse(0, 0, pupilR * 0.42, pupilR, 0, 0, Math.PI * 2)
    ctx.fill()
    ctx.restore()
  }

  // Блик в глазах
  ctx.fillStyle = 'rgba(255,255,255,0.75)'
  for (const ey of [-eyeDist, eyeDist]) {
    ctx.beginPath()
    ctx.arc(eyeFwd + eyeR * 0.2, ey - eyeR * 0.25, eyeR * 0.22, 0, Math.PI * 2)
    ctx.fill()
  }

  // ── 6. ЯЗЫК ───────────────────────────────────────────────────────────────
  if (cell >= 18) {
    const tongueWag = snake.isEscaping
      ? Math.sin(Date.now() * 0.025) * 0.32   // виляет когда бежит
      : 0

    ctx.save()
    ctx.strokeStyle = '#f43f5e'
    ctx.lineWidth = Math.max(hr * 0.13, 1)
    ctx.lineCap = 'round'

    // Основа языка
    const tBase = hr * 1.1
    const tLen  = hr * 0.50
    const tFork = hr * 0.30

    ctx.beginPath()
    ctx.moveTo(tBase, 0)
    ctx.lineTo(tBase + tLen, tongueWag * hr)
    // Вилка
    ctx.moveTo(tBase + tLen, tongueWag * hr)
    ctx.lineTo(tBase + tLen + tFork,  tongueWag * hr - hr * 0.20)
    ctx.moveTo(tBase + tLen, tongueWag * hr)
    ctx.lineTo(tBase + tLen + tFork,  tongueWag * hr + hr * 0.20)
    ctx.stroke()
    ctx.restore()
  }

  ctx.restore() // голова
  ctx.restore() // общий save
}