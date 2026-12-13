// Time Multiplies • deterministic canvas film. All coordinates reference a 1920x1080 stage.
import { createCanvas, loadImage, GlobalFonts, Path2D } from '@napi-rs/canvas'
import fs from 'node:fs'
import { once } from 'node:events'
const [mode = 'sheet', arg = '0', last = '45', fps = '60'] = process.argv.slice(2)
const W = 1920,
  H = 1080,
  PI = Math.PI,
  T = 2 * PI,
  { sin, cos, sqrt, abs, floor, min, max } = Math
const P = '#fffcf6',
  K = '#26211b',
  Y = '#ffe5a0',
  O = '#ffbd33',
  B = '#cfe2ff',
  V = '#e1d8ff',
  R = '#ffd6e6',
  M = '#c7efda',
  A = '#ffd5c4',
  blue = '#2a60cd',
  red = '#cf422b',
  purple = '#694bca',
  green = '#126c4c'
const colors = [Y, B, A, V, M, R],
  inks = [K, blue, red, purple, green]
const fonts = ['Display', 'Hand', 'UI', 'Body', 'Mono']
for (const f of fonts) GlobalFonts.registerFromPath('media/' + f + '.ttf', 'TM' + f)
let c,
  t = 0,
  f = 0
const cv = createCanvas(W, H)
c = cv.getContext('2d')
const ids = JSON.parse(fs.readFileSync('media/ids.json')),
  atlas = await loadImage('media/atlas.png')
const im = {},
  movie = {}
const clamp = (x) => min(1, max(0, x)),
  lerp = (a, b, s) => a + (b - a) * s,
  seg = (a, b, v = t) => clamp((v - a) / (b - a)),
  sm = (x) => x * x * (3 - 2 * x),
  s = (a, b, v = t) => sm(seg(a, b, v)),
  out = (x) => 1 - (1 - x) ** 3,
  e = (a, b, v = t) => out(seg(a, b, v)),
  pop = (a, b, v = t) => {
    let x = seg(a, b, v) - 1
    return 1 + 2.65 * x * x * x + 1.65 * x * x
  }
const rand = (i) => {
  let a = sin(142.25 * i + 63.887) * 8231.588
  return a - floor(a)
}
function g(x, y, z, rot, draw, ys = z) {
  if (abs(z) < 0.0001 || abs(ys) < 0.0001) return
  c.save()
  c.translate(x, y)
  if (rot) c.rotate(rot)
  c.scale(z, ys)
  draw()
  c.restore()
}
function alpha(a, draw) {
  if (a <= 0) return
  c.save()
  c.globalAlpha *= min(1, a)
  draw()
  c.restore()
}
function paint(color, sw = 0, stroke = K) {
  if (color) {
    c.fillStyle = color
    c.fill()
  }
  if (sw) {
    c.strokeStyle = stroke
    c.lineWidth = sw
    c.stroke()
  }
}
function bg(color) {
  c.fillStyle = color
  c.fillRect(-3, -3, W + 6, H + 6)
}
function dot(x, y, r, col = K, sw = 0, stroke = K) {
  if (r <= 0.01) return
  c.beginPath()
  c.arc(x, y, r, 0, T)
  paint(col, sw, stroke)
}
function box(x, y, w, h, r = 0, col = K, sw = 0, stroke = K) {
  if (w <= 0 || h <= 0) return
  c.beginPath()
  c.roundRect(x - w / 2, y - h / 2, w, h, r)
  paint(col, sw, stroke)
}
function line(x, y, X, Y, w = 6, col = K) {
  c.beginPath()
  c.moveTo(x, y)
  c.lineTo(X, Y)
  paint(null, w, col)
}
function draw(d, col = K, w = 7, fill = null) {
  const p = new Path2D(d)
  if (fill) {
    c.fillStyle = fill
    c.fill(p)
  }
  if (w) {
    c.lineWidth = w
    c.strokeStyle = col
    c.stroke(p)
  }
}
function text(str, x, y, size, col = K, font = 0, align = 'center', space = 0) {
  c.font = size + 'px TM' + fonts[font]
  c.textAlign = align
  c.letterSpacing = space + 'px'
  const b = c.measureText(str)
  c.fillStyle = col
  c.fillText(str, x, y + (b.actualBoundingBoxAscent - b.actualBoundingBoxDescent) / 2)
  c.letterSpacing = '0px'
}
function label(str, x, y, w, col = K, font = 0, tracking = -0.045) {
  c.font = '200px TM' + fonts[font]
  let a = c.measureText(str).width + tracking * 200 * str.length
  const size = (200 * w) / a
  text(str, x, y, size, col, font, 'center', tracking * size)
}
function cascade(str, x, y, w, a, d, col = K, turn = 0, delay = 0.028) {
  c.font = '200px TMDisplay'
  const chars = [...str],
    lens = chars.map((q) => c.measureText(q).width - 8.4)
  const scale = w / lens.reduce((a, b) => a + b, 0)
  let dx = x - w / 2
  chars.forEach((q, i) => {
    let h = pop(a + delay * i, a + d + delay * i),
      l = lens[i] * scale
    g(
      dx + l * 0.5,
      y + (1 - h) * 125 + (turn ? turn * sin(i * 0.89 + t * 4) : 0),
      max(0, h) * scale,
      (1 - h) * -0.43 + turn * 0.003 * sin(t * 5 + i),
      () => text(q, 0, 0, 200, col),
    )
    dx += l
  })
}
function rough(x, y, w, h, col = K, pr = 1, rot = 0, th = 7) {
  g(x, y, 1, rot, () => {
    c.beginPath()
    for (let i = 0; i <= 92 * pr; i++) {
      let a = (i / 92) * T * 1.065 - 0.32,
        r = 0.5 + 0.009 * sin(3 * a + t * 1.8) + 0.004 * cos(a * 7)
      let X = w * r * cos(a),
        Y = h * (r + 0.012 * sin(2 * a)) * sin(a) + i * 0.14 - 6
      if (!i) c.moveTo(X, Y)
      else c.lineTo(X, Y)
    }
    paint(null, th, col)
  })
}
function spark(x, y, r, col = K, angle = 0, n = 8) {
  g(x, y, r / 100, angle, () => {
    for (let j = 0; j < n; j++)
      g(0, 0, 1, (j * PI) / n, () => line(-92 + rand(j) * 13, 0, 91 - rand(j + 2) * 11, 1, 14, col))
  })
}
function glint(x, y, r, col = K, a = 0) {
  g(x, y, r / 100, a, () => draw('M-94 1 Q-6 -4 0 -98 Q5 -6 91 0 Q6 7 1 99 Q-6 9 -94 1Z', col, 5, col))
}
function burst(x, y, r, q, col = K, n = 15, seed = 1) {
  if (q <= 0 || q >= 1) return
  for (let j = 0; j < n; j++) {
    let u = rand(j + seed) * 0.43,
      a = (T * (j + u)) / n,
      h = (0.59 + rand(j + 10) * 0.41) * r,
      l = h * e(0, 0.87, q),
      z = h * s(0.12, 1, q)
    line(x + z * cos(a), y + z * sin(a), x + l * cos(a), y + l * sin(a), 3 + rand(j + 19) * 10, col)
  }
}
function highlight(x, y, w, h, col, progress = 1, angle = -0.047) {
  g(x, y, 1, angle, () => {
    if (progress <= 0) return
    let d = w * progress
    c.beginPath()
    c.moveTo(-w / 2, 0)
    c.quadraticCurveTo(-w / 2 + d * 0.44, -h * 0.2, -w / 2 + d, h * 0.035)
    paint(null, h, col)
    c.beginPath()
    c.moveTo(-w / 2 + 6, h * 0.53)
    c.quadraticCurveTo(-w / 2 + d * 0.5, h * 0.36, -w / 2 + d - 8, h * 0.46)
    paint(null, h * 0.19, col)
  })
}
function arrow(x, y, z = 1, rot = 0, col = K, pr = 1) {
  g(x, y, z, rot, () => {
    c.setLineDash([max(1, pr * 460), 1000])
    draw('M0 0 Q110 55 122 7 C134 -61 46 -4 111 31 Q169 65 238 -21', col, 7)
    c.setLineDash([])
    if (pr > 0.85) draw('M198 -20 Q216 -18 241 -26 L236 18', col, 8)
  })
}
function tick(x, y, r, col = K, pr = 1) {
  g(x, y, r / 100, 0, () => {
    c.setLineDash([max(0, pr * 220), 1000])
    draw('M-63 -3 L-18 51 Q41 -34 84 -61', col, 21)
    c.setLineDash([])
  })
}
function smile(x, y, r, rot = 0, col = K) {
  g(x, y, r / 100, rot, () => {
    rough(0, 0, 194, 186, col, 1, 0, 8)
    dot(-30, -16, 9, col)
    dot(31, -19, 9, col)
    draw('M-50 17 C-23 58 30 58 49 9', col, 8)
  })
}
function clks(x, y, r, rot, col = K, fill = P) {
  g(x, y, r / 100, 0, () => {
    dot(0, 0, 98, fill, 5, col)
    for (let j = 0; j < 12; j++)
      g(0, 0, 1, (j * T) / 12, () => line(0, -83, 0, j % 3 ? -78 : -69, 5, col))
    g(0, 0, 1, rot, () => line(0, 0, 0, -60, 8, col))
    g(0, 0, 1, rot * 0.22 - 1.2, () => line(0, 0, 0, -45, 9, col))
    dot(0, 0, 8, col)
  })
}
function clockrim(x, y, r, pr = 1, rot = 0, col = K) {
  g(x, y, 1, rot, () => {
    for (let j = 0; j < 60 * pr; j++) {
      let a = (j * T) / 60,
        rr = r - (j % 5 ? r * 0.025 : r * 0.083)
      line(r * sin(a), r * cos(a), rr * sin(a), rr * cos(a), j % 5 ? 3 : 6, col)
    }
  })
}
function petal(x, y, r, col, rot, n = 9) {
  g(x, y, 1, rot, () => {
    for (let j = 0; j < n; j++) {
      let a = (j * T) / n
      dot(r * 0.6 * cos(a), r * 0.6 * sin(a), r * 0.4, col)
    }
    dot(0, 0, r * 0.6, col)
  })
}
function shot(img, x, y, w, h, fx = 0.5, fy = 0.5, zoom = 1) {
  if (!img || w < 0.01 || h < 0.01) return
  let z = max(w / img.width, h / img.height) * zoom,
    sw = w / z,
    sh = h / z
  c.drawImage(img, (img.width - sw) * fx, (img.height - sh) * fy, sw, sh, x - w * 0.5, y - h * 0.5, w, h)
}
function circ(img, x, y, r, fx = 0.5, fy = 0.5, z = 1) {
  if (r <= 0.1) return
  c.save()
  dot(x, y, r, null)
  c.clip()
  shot(img, x, y, r * 2, r * 2, fx, fy, z)
  c.restore()
}
function photo(i, x, y, w, h, a = 0, pad = 13, fx = 0.5, fy = 0.5) {
  g(x, y, 1, a, () => {
    box(7, 11, w + 2 * pad, h + 2 * pad, 3, '#251c151c')
    box(0, 0, w + 2 * pad, h + 2 * pad, 3, '#fff')
    shot(im[i], 0, 0, w, h, fx, fy)
  })
}
function cut(i, x, y, h, a = 0, flip = 1) {
  let b = im['s' + i]
  if (!b || h <= 0.1) return
  let w = (h * b.width) / b.height
  g(x, y, flip, a, () => c.drawImage(b, -w / 2, -h / 2, w, h), 1)
}
function bead(i, x, y, r) {
  if (r < 0.4) return
  let k = (((i * 73 + 11) % ids.length) + ids.length) % ids.length
  c.drawImage(atlas, (k % 12) * 160, floor(k / 12) * 160, 160, 160, x - r, y - r, 2 * r, 2 * r)
}
function crop(x, y, w, h, r, fn) {
  c.save()
  box(x, y, w, h, r, null)
  c.clip()
  fn()
  c.restore()
}
function clip(id, start, n, rate = 1) {
  return movie[id + '-' + (1 + min(n - 1, floor(max(0, t - start) * 24 * rate)))]
}
function scatter(q, x, y, rad = 940, n = 95, seed = 0) {
  for (let i = 0; i < n; i++) {
    let theta = rand(i + seed) * T,
      dist = (0.45 + rand(11 * i + seed) * 0.92) * rad * e(0, 1.2, q)
    let z = sin(seg(0, 1, q) * PI) * (0.3 + rand(i - 10))
    g(x + dist * cos(theta), y + dist * sin(theta) + q * q * 260, z, theta + q * 7, () => {
      let color = [blue, red, '#ff9e12', '#148663', K, '#ef74a4'][i % 6]
      if (i % 3) box(0, 0, 12, 31, 3, color)
      else dot(0, 0, 9, color)
    })
  }
}
function fadePaper(x, y, r, col = P) {
  dot(x, y, r, col)
}
// Rasterize type once as a particle destination with deterministic Poisson-like hex spacing.
function targets(lines, N) {
  let cc = createCanvas(W, H),
    old = c
  c = cc.getContext('2d')
  for (let l of lines) label(...l)
  const data = c.getImageData(0, 0, W, H).data
  c = old
  let points = [],
    d = 39
  while (points.length < N) {
    points = []
    d -= 0.4
    for (let row = 0; row * d * 0.866 < H; row++)
      for (let x = 8 + ((row % 2) * d) / 2; x < W; x += d) {
        const y = row * d * 0.866 + 3
        if (data[(floor(x) + W * floor(y)) * 4 + 3] > 128) points.push([x, y, d * 0.49])
      }
  }
  return Array.from({ length: N }, (_, i) => points[floor((i * points.length) / N)])
}
const origin = targets([['1', 377, 532, 372]], 600),
  ten = targets([['10', 535, 535, 823]], 600),
  final = targets(
    [
      ['TIME', 960, 301, 940],
      ['MULTIPLIES', 960, 738, 1690],
    ],
    600,
  )
function around(x, y, scale, rot, fn) {
  g(x, y, scale, rot, () => {
    c.translate(-x, -y)
    fn()
  })
}
// I. Give every bead one trajectory through the number, the crowd, and the equation.
function opening() {
  const snap = seg(0.5, 1.52),
    q = sm(snap),
    enter = s(2.32, 3.1)
  if (t < 3.1) {
    const zoom = 1 + enter ** 3 * 5
    g(960 - 225 * (1 - enter), 540, zoom, enter * 0.13, () => {
      c.translate(-735, -540)
      if (t < 0.5) {
        let k = e(0, 0.26)
        highlight(1117, 624, 1030, 73, Y, e(0.06, 0.42))
        g(377, 532, 0.86 + k * 0.14 - 0.1 * s(0.43, 0.55), -0.12 * (1 - k), () => label('1', 0, 0, 372))
        clockrim(323, 526, 298, 0.98 + sin(t * 7) * 0.02, t * 0.19)
        label('MINUTE', 1160, 533, 1080)
        const h = seg(0, 0.51)
        dot(lerp(1820, 410, h ** 1.3), 550 - 360 * sin(PI * h), 50 + h * 19, O, 5)
        if (t > 0.36) burst(400, 527, 500, seg(0.36, 0.92), K, 12)
      }
      if (t >= 0.5) {
        if (t < 0.95)
          g(1160, 533, 1 - e(0.51, 0.96), -0.25 * e(0.51, 0.94), () => label('MINUTE', 0, 0, 1080))
        for (let i = 0; i < 600; i++) {
          const [a, b, r] = origin[i],
            [x, y, l] = ten[(i * 293) % 600],
            wave = sin(snap * PI)
          let p = sm(clamp(snap * 1.24 - 0.23 * rand(i + 82))),
            theta = rand(i) * T,
            dist = (260 + 944 * rand(i + 600)) * wave
          const px = lerp(a, x, p) + dist * cos(theta) + 190 * wave,
            py = lerp(b, y, p) + dist * 0.68 * sin(theta)
          bead(i, px, py, lerp(r, l, p) * (1 + 0.055 * sin(t * 6 + i)) + wave * rand(i + 35) ** 4 * 50)
        }
        if (t < 1.48) burst(374, 533, 1020, seg(0.51, 1.48), O, 23)
        if (t > 1.0) {
          highlight(1417, 668, 739, 54, Y, e(1.23, 1.71))
          cascade('HOURS', 1413, 540, 800, 1.02, 0.44, K)
          glint(1764, 302, 56 * pop(1.4, 1.78), K, t * 0.65)
          rough(702, 532, 607, 785, K, e(1.54, 2.15), -0.17, 6)
          arrow(1198, 347, 0.89, 3.23, K, e(1.61, 2.27))
        }
      }
    })
  }
  if (t > 2.38) {
    const progress = s(2.38, 3.01),
      grid = s(4.65, 5.94),
      exit = s(6.53, 7.07)
    c.save()
    if (t < 3.03) {
      dot(703 + 250 * progress, 540, 1250 * progress, null)
      c.clip()
    }
    bg(K)
    for (let i = 0; i < 600; i++) {
      let k = i % 40,
        j = floor(i / 40),
        r = rand(i),
        a = (k / 40) * T + rand(j) * 0.45 + t * (0.07 + 0.03 * j) + 0.46 * j
      const d = 335 + j * 53 + 85 * r + (t - 3.3) * 72 + (1 - progress) * 1000
      const l = s(4.65 + 0.31 * r, 5.91)
      const x = lerp(960 + d * 1.26 * cos(a), 78 + 45.2 * k, l),
        y = lerp(540 + d * 0.795 * sin(a), 51 + j * 70, l)
      let h = lerp((j > 8 ? 80 : 24) + j ** 1.4 * 1.7 * r, 20.5, l)
      if (j < 5 && j > 0) h *= 0.96
      bead(i, x, y, h * (0.95 + 0.05 * sin(t * 3 + i)))
    }
    // Near photographs ride the far array on a slightly faster orbit.
    const reveal = s(2.72, 3.35) * (1 - s(4.63, 5.49))
    if (reveal > 0)
      for (let k = 0; k < 8; k++) {
        const i = [168, 124, 223, 50, 251, 238, 164, 31][k],
          a = (k * PI) / 4 + 0.09 + 0.21 * (t - 3)
        let x = 960 + 753 * cos(a),
          y = 540 + 433 * sin(a)
        let h = reveal * (105 + 13 * sin(4 * t + k))
        dot(x, y, h + 7 * reveal, P)
        circ(im[i], x, y, h, 0.5, [0.07, 0.18, 0.25, 0.22, 0.16, 0.2, 0.27, 0.19][k])
        if (t > 3.76) {
          let u = s(3.76 + 0.048 * k, 4.12 + 0.048 * k)
          g(x + h * 0.71, y + h * 0.75, reveal * u, 0, () => clks(0, 0, 45, t * PI * 3 + k, K, Y))
        }
      }
    let ts = s(4.11, 4.46)
    g(960, 526, pop(2.64, 3.23) * (1 + 0.05 * sin(PI * t)) * (1 - ts), 0, () => {
      label('600', 0, -27, 686, P)
      text('PEOPLE', 0, 169, 49, Y, 4, 'center', 10)
      rough(0, -11, 859, 520, Y, e(3.16, 3.89), -0.11, 6)
    })
    if (t >= 4.26) {
      const a = pop(4.28, 4.7),
        w = lerp(692, 1530, s(4.87, 5.35))
      g(960, 540, a, 0.085 * (1 - grid), () => {
        box(0, 0, w, 245, 130, P, 10, K)
        if (t < 5.03) label('1 MINUTE', 0, 0, 521)
        else
          g(0, 0, w / 1530, 0, () => {
            label('600 × 1 MINUTE', -279, 0, 876)
            text('=', 237, 0, 105)
            highlight(486, 47, 351, 49, Y, e(5.15, 5.6))
            label('10 HOURS', 491, 0, 387)
          })
      })
      if (t > 5.85)
        g(960, 790, pop(5.85, 6.2), -0.08, () => {
          box(0, 0, 539, 119, 4, Y)
          label('all at once.', 0, -2, 361, K, 1, 0)
        })
    }
    if (exit > 0) {
      g(959, 540, exit * 4.6, exit * 1.46, () => {
        box(0, 0, 623, 144, 73, Y)
        box(0, 0, 144, 624, 73, Y)
        dot(0, 0, 320 * s(6.77, 7.05), P)
      })
    }
    c.restore()
  }
}
function rhythm(x, y, sx, col = K, n = 51) {
  for (let j = 0; j < n; j++) {
    let h =
      11 +
      (0.45 + 0.55 * sin(j * 0.35 + t * 7) ** 2) *
        (0.25 + 0.75 * sin(j * 1.29 + t * 4) ** 2) *
        sx *
        (0.5 + 0.5 * sin((PI * j) / n))
    line(x + j * 16, y + h, x + j * 16, y - h, 7, col)
  }
}
function humanity() {
  if (t < 7.04) opening()
  if (t < 9.96) {
    let begin = s(6.83, 7.14),
      z = s(7.35, 8.06),
      cutover = s(8.94, 9.66),
      rot = (t - 7) * 0.08
    g(960, 540, begin, 0, () => {
      dot(0, 0, 1350, P)
      if (t < 7.51) circlip()
      function circlip() {
        circ(clip(24, 6.89, 9, 0.6), 0, 0, 562 - 203 * z)
      }
      const x = lerp(0, -432, z)
      dot(x, 0, 472, Y)
      if (t < 7.52) circ(clip(24, 6.9, 9, 0.6), x, 0, 439, 0.54, 0.65)
      if (t > 7.26) {
        g(x, 0, pop(7.26, 7.68), 0, () => {
          clockrim(0, 0, 493, 1, rot * 1.6)
          rhythm(276, 9, 167, blue)
          cut(41, -24 + sin(t * 8) * 11, 17, 614 + 29 * cos(t * PI * 4), -0.3 + rot)
          burst(30, 12, 695, seg(7.33, 7.9), K, 20)
          if (t > 7.97) burst(0, -20, 667, seg(7.97, 8.58), red, 17)
        })
      }
      if (t > 7.4) {
        g(1108 - 618 * z, 0, 1, 0, () => {
          petal(27, 15, 422, B, rot * 2, 11)
          shotInside()
          function shotInside() {
            circ(clip(216, 7.5, 36, 0.96), 37, 12, 350, 0.52, 0.38, 1.15)
          }
          glint(325, -257, 67, K, t * 0.53)
          spark(-258, 258, 81, O, rot)
          g(-75, 259, pop(7.73, 8.18), -0.135, () => {
            highlight(-17, 20, 462, 125, P)
            label('home.', 0, 0, 392, K, 1, -0.044)
          })
        })
      }
      if (t > 8.94) {
        const rr = 1210 * cutover ** 1.4
        dot(473 - 473 * cutover, 0, rr, Y)
        circ(im[76], 473 - 473 * cutover, 0, rr * 0.96, 0.57, 0.48, 1.24 - cutover * 0.18)
      }
    })
  }
  if (t >= 9.55 && t < 11.97) {
    const a = s(9.55, 10.13),
      b = s(10.38, 10.91),
      h = s(11.58, 12.08)
    bg(lerpColor(Y, P, b))
    circ(im[76], 960 - 502 * a, 540, 1129 - 746 * a, 0.57, 0.48, 1.03 + 0.07 * a)
    g(1346, 541, a * 0.99, 0, () => {
      label('STEP', 0, 0, 773)
      arrow(-116, 247, 1, 3.37, K, e(9.91, 10.4))
    })
    if (t > 10.38) {
      g(960, 540, b, -0.07 * (1 - b), () => {
        dot(0, 0, 1498, B)
        let d = t - 10.93
        clockrim(0, 8, 535, 1, d * 0.4)
        dot(0, 0, 465, Y)
        g(0, 0, 1 + d * 0.05, 0, () => cascade('DANCE', 0, -18, 1760, 10.41, 0.43, K, 18, 0.04))
        cut(164, 3 + 79 * sin(d * 2), 39 + 120 * (1 - b), 972 * (1 + d * 0.043), -0.07 + d * 0.19)
        glint(-575, -283, 69, K, -t * 0.89)
        spark(501, 306, 78, red, t * 0.6)
        arrow(161, -253, 0.9, -0.56, K, e(10.84, 11.49))
        burst(0, 0, 960, seg(10.55, 11.3), P, 24)
      })
    }
    dot(960, 540, h * 1327, P)
  }
  if (t >= 11.8) {
    let a = s(11.8, 12.27),
      b = s(12.45, 13.1),
      z = s(13.59, 14.05)
    if (t >= 11.965) bg(P)
    g(960, 540, a, 0, () => {
      dot(-628 + 220 * b, 0, 336 + 0.6 * 115 * b, R)
      dot(598 - 240 * b, 0, 355 + 35 * b, V)
      if (t < 12.99) {
        g(0, 0, 1 - b, 0, () => {
          label('STRANGERS', 0, 0, 873)
          rough(0, 0, 916, 257, red, e(12.14, 12.64), -0.05)
        })
        cut(168, -775 - 340 * b, 156, 882, 0.094)
        cut(251, 761 + 420 * b, 165, 860, -0.1)
      }
      if (t > 12.48) {
        cascade('FRIENDS', 0, -286, 1465, 12.48, 0.4, K, 4, 0.029)
        cut(124, 128, 229 + 845 * (1 - b), 843, -0.09 + 0.033 * (t - 13))
        cut(123, -552 + 38 * (t - 13), 276 + 800 * (1 - b), 765, 0.04)
        cut(238, 648 - 47 * (t - 13), 282 + 885 * (1 - b), 747, -0.077)
        glint(-633, -94, 64, O, t)
        spark(404, 4, 56 * b, blue, -t)
        drawHeart(-72, -126, 61 * pop(12.93, 13.24), -0.16)
        scatter(seg(12.64, 13.91), 0, 8, 982, 74, 56)
        alpha(0.51 * (1 - s(13.43, 13.6)) * s(13.39, 13.43), () => {
          box(0, 0, 2000, 1176, 0, '#fff')
        })
      }
    })
    if (z > 0) g(960, 1600 - z * 1060, 1.45 - 0.27 * z, 0.17 - 0.17 * z, () => calendar(0))
  }
}
function lerpColor(a, b, u) {
  return (
    '#' +
    [1, 3, 5]
      .map((i) =>
        Math.round(lerp(parseInt(a.slice(i, i + 2), 16), parseInt(b.slice(i, i + 2), 16), u))
          .toString(16)
          .padStart(2, '0'),
      )
      .join('')
  )
}
function drawHeart(x, y, r, a = 0, col = red) {
  g(x, y, r / 100, a, () =>
    draw('M-2 91 Q-143 -1 -85 -60 Q-40 -94 -3 -30 Q40 -112 81 -66 C136 -14 43 58 -2 91Z', col, 12),
  )
}
// II. Hands keeping time become hands keeping track.
function card(w, h, r, col = P, shadow = K, l = 5) {
  box(12, 15, w, h, r, shadow, l, K)
  box(0, 0, w, h, r, col, l, K)
}
function calendar(u) {
  card(725, 715, 51, P, blue, 7)
  crop(0, 0, 725, 715, 51, () => box(0, -284, 725, 160, 0, B))
  line(-359, -206, 359, -206, 6)
  box(0, 0, 725, 715, 51, null, 7)
  for (let i of [-230, 230]) {
    box(i, -350, 45, 116, 23, P, 6)
    line(i - 8, -378, i - 8, -338, 6)
  }
  text('OCTOBER', 0, -281, 53, K, 4, 'center', 3)
  label('18', 0, 57, 378)
  rough(0, 47, 527, 452, red, e(14.06, 14.78), -0.23, 11)
}
function sticky(str, x, y, w, h, col, a, tape = true) {
  g(x, y, 1, a, () => {
    box(10, 11, w, h, 2, '#34250a23')
    box(0, 0, w, h, 2, col)
    if (tape) box(0, -h * 0.5, 140, 47, 0, '#f7ead3da')
    label(str, 0, 0, w * 0.79, K, 1, 0.005)
  })
}
function ledger(x, y, angle) {
  g(x, y, 1, angle, () => {
    box(17, 10, 574, 962, 5, '#19140520')
    box(0, 0, 574, 952, 0, '#fff')
    for (let j = 0; j < 20; j++) {
      dot(-273.5 + j * 28.8, -479, 11, A)
      dot(-273.5 + j * 28.8, 480, 11, A)
    }
    text('CULTURE NIGHT', 0, -381, 48, K, 4, 'center', 2)
    text('EXPENSES   /   OCT 18', 0, -308, 27, K, 4)
    for (let h of [-244, 158, 177]) {
      c.setLineDash([11, 12])
      line(-240, h, 240, h, 3)
      c.setLineDash([])
    }
    for (let [i, [a, b]] of [
      ['Sound', '320.00'],
      ['Decor', '85.00'],
      ['Posters', '46.00'],
      ['Food', '250.00'],
    ].entries()) {
      text(a, -229, -166 + 85 * i, 37, K, 4, 'left')
      text(b, 229, -166 + 85 * i, 37, K, 4, 'right')
    }
    text('TOTAL', -234, 262, 44, K, 4, 'left')
    text('$701.00', 235, 262, 50, K, 4, 'right')
    for (let i = 0; i < 83; i++) box(-194 + 4.7 * i, 389, 1 + rand(i) * 3.6, 93, 0, K)
    rough(132, 260, 274, 98, red, e(16.14, 16.57), -0.09, 7)
  })
}
function calc(x, y, z, a) {
  g(x, y, z, a, () => {
    draw(
      'M-28 54 Q-66 95 -54 148 L-85 142 M34 72 Q68 95 107 89 L113 116 M-74 -21 Q-137 -18 -145 -84 M66 -39 Q145 -28 142 -97',
      K,
      8,
    )
    box(6, 7, 168, 212, 21, K)
    box(0, 0, 168, 212, 21, Y, 7)
    box(0, -51, 133, 69, 12, P, 6)
    dot(-27, -57, 6)
    dot(28, -56, 6)
    draw('M-12 -35 Q2 -50 15 -35', K, 6)
    for (let i = 0; i < 12; i++) dot(((i % 4) - 1.5) * 32, 5 + floor(i / 4) * 31, 9, i == 11 ? red : K)
    draw('M-116 -83 L-156 -117 M129 -108 L147 -155 M110 -120 L106 -152', K, 7)
  })
}
function grid(col, w = 94) {
  c.save()
  c.strokeStyle = col
  c.lineWidth = 1.7
  c.beginPath()
  for (let i = -14; i < 15; i++) {
    c.moveTo(w * i, -900)
    c.lineTo(w * i, 900)
    c.moveTo(-1300, w * i)
    c.lineTo(1300, w * i)
  }
  c.stroke()
  c.restore()
}
function bubble(x, y, z, j, a = 0) {
  g(x, y, z, a, () => {
    const col = [P, B, Y, V, M, A][j % 6]
    card(473, 143, 69, col, K, 5)
    draw('M-150 56 Q-145 90 -178 109 Q-100 108 -86 64', K, 5, col)
    text('what time?', 0, 1, 72, K, 2)
    if (j % 2 == 0) {
      dot(215, -60, 39, red, 4)
      text(String(j + 1), 215, -60, 39, P, 2)
    }
  })
}
function work(ti) {
  const shift = s(15.48, 16.14),
    shift2 = s(17.42, 18.14),
    u = t - 14
  bg(lerpColor(lerpColor(B, A, shift), Y, shift2))
  g(960, 540, 1, 0.07 - 0.12 * shift, () => grid('#32221b20'))
  if (t < 16.15) {
    g(960 - 973 * shift, 540, 1, 0, () => {
      const a = s(14, 14.54)
      g(-538 + 70 * a, -20, 1.05 + 0.08 * sin(t * 2), -0.14, () => {
        box(0, 0, 775, 696, 0, P)
        shot(clip(495, 14, 33, 0.78), 0, 0, 743, 664, 0.78, 0.6)
        box(-29, -340, 224, 58, 1, '#e8d6aba8')
      })
      g(41 + 255 * a, 0, 1.18 - 0.18 * a, 0.07 * a, () => calendar(u))
      g(431, 272, pop(14.58, 14.97), -0.18, () => {
        sticky('Book venue', 0, 0, 538, 201, Y, 0)
        tick(275, -29, 81, green, e(14.96, 15.23))
      })
      arrow(-286, 235, 1, -0.76, K, e(14.4, 14.88))
      spark(649, -357, 72, blue, 0.4 * t)
    })
  }
  if (t >= 15.46 && t < 18.15) {
    g(960 + 1350 * (1 - shift), 540 + 1284 * shift2, 0.81 + 0.19 * shift, 0, () => {
      g(411, 0, 1, 0.087, () => {
        box(0, 0, 873, 776, 0, P)
        shot(clip(528, 16, 18, 0.45), 0, 0, 840, 744, 0.55, 0.53)
        box(-32, -378, 217, 57, 1, '#f6ebcea8')
      })
      for (let i of [-1, 1])
        g(-465 + i * 165, -12, 1, 0.33 * i + 0.057 * sin(t * 5), () =>
          box(0, 0, 466, 825, 4, i < 0 ? V : Y, 4),
        )
      ledger(-381, -20 + 1044 * (1 - shift), -0.095 + 0.044 * sin(u * 2.2))
      g(424, -242, pop(16.02, 16.45), -0.099, () => {
        highlight(0, 40, 599, 111, Y)
        label('Budget', 0, 0, 584)
      })
      calc(78, 221 - 22 * sin(t * 15), 1.35 * pop(16.33, 16.8), 0.24 * sin(t * 8))
      glint(-769, 165, 70, red, t)
      for (let k = 0; k < 3; k++)
        g(
          363 + 167 * k,
          361 - (k % 2) * 34 + 27 * sin(9 * t + k),
          pop(16.66 + k * 0.13, 17.05 + k * 0.13),
          0.4 * sin(7 * t + k),
          () => {
            dot(4, 8, 82, K)
            dot(0, 0, 82, Y, 6)
            dot(0, 0, 64, null, 4)
            text('$', 0, 0, 97)
          },
        )
    })
  }
  if (t > 17.43 && t < 20.36) {
    let a = shift2,
      v = s(18.02, 18.58),
      exit = s(19.68, 20.24)
    g(960 + 364 * exit, 540, 1 + exit * 0.18, -0.15 * exit, () => {
      let xx = 403 * (1 - v)
      dot(xx, 0, 1460 * a, Y)
      if (t > 17.65) {
        clockrim(xx, 0, 477 * a, 1, t * 0.14)
        clks(xx, 0, 369 * a, t * 7, K, P)
      }
      g(0, 0, v, 0, () => {
        g(-537, -38, 0.92, -0.126, () => {
          photo(188, 0, 0, 747, 723, 0, 22, 0.71, 0.5)
          box(-29, -376, 213, 60, 0, '#eadfbcac')
        })
        cut(16, -438 + 45 * sin(t * 3), 70, 807, 0.035 * sin(t * 4))
        g(345, -18, 1, 0.083, () => {
          card(840, 453, 43, P, K, 7)
          text('CULTURAL SHOW', -349, -136, 36, purple, 4, 'left', 2)
          label('Rehearsal', 0, -12, 722)
          highlight(-80, 139, 519, 51, B, e(18.36, 18.82))
          text('6 PM  ·  Studio B', -349, 130, 59, K, 2, 'left')
        })
        cut(275, 646, 229 + 16 * sin(11 * t), 335, -0.45)
        glint(-68, -258, 70, red, -t * 0.8)
        g(128, 274, pop(18.73, 19.17), -0.18, () => sticky('Who’s coming?', 0, 0, 446, 157, V, 0))
      })
    })
  }
}
function messages() {
  let a = s(19.55, 20.27),
    z = s(21.51, 22.14)
  if (t > 20.24) bg(V)
  dot(960, 540, 1220 * a, V)
  if (t < 22.15)
    g(960, 540, (0.6 + a * 0.4) * (1 - z * 0.65), -0.12 * z, () => {
      circ(clip(576, 19.8, 24, 0.61), 0, 0, 428 * a)
      let pos = [
        [-478, -329],
        [419, -290],
        [-562, 24],
        [498, -26],
        [-459, 319],
        [385, 333],
        [4, -348],
        [39, 360],
        [-657, -168],
        [642, 181],
        [-308, 152],
        [96, 4],
      ]
      for (let [i, [x, y]] of pos.entries()) {
        const start = 19.83 + i * 0.156,
          k = pop(start, start + 0.26)
        bubble(
          x * (1 - z) + 13 * sin(i + t * 5),
          y * (1 - z),
          k * (1 + 0.09 * sin(i) + 0.02 * sin(t * 9 + i)) * (1 - z),
          i,
          (rand(i) - 0.5) * 0.41 + z * 2,
        )
      }
    })
  if (t > 21.57) dot(960, 540, 1250 * z, K)
}
function track() {
  const sw = s(23.32, 23.79),
    collapse = s(24.44, 24.98)
  bg(lerpColor(K, P, s(24.41, 24.72)))
  g(960, 540, 1 - collapse, -0.17 * collapse, () => {
    box(0, 0, 2060, 1640, 0, K)
    if (sw > 0) alpha(sw, () => grid('#f7efde38', 130))
    for (let i = 0; i < 22; i++) {
      const a = (i * T) / 22 + 0.27 * (t - 22),
        x = 987 * cos(a),
        y = 584 * sin(a)
      bead(i + 31, x, y, (105 + 45 * sin(i * 3.8)) * (1 - sw))
      if (sw > 0)
        dot(lerp(x, ((i % 11) - 5) * 174, sw), lerp(y, i < 11 ? -415 : 414, sw), 15 * sw, colors[i % 6])
    }
    const k = pop(21.87, 22.31)
    g(0, 0, k, 0, () => {
      label('KEEPING', 0, -149, 1092, P)
      if (sw < 0.5) g(0, 147, 1 - 2 * sw, 0, () => label('TIME', 0, 0, 870, Y))
      if (sw > 0.5) g(0, 152, 2 * sw - 1, 0, () => label('TRACK', 0, 0, 1097, A))
      if (sw < 0.42)
        alpha(1 - sw * 2.4, () => {
          cut(39, -669, 67 + 27 * cos(t * 7), 754, -0.15)
          cut(164, 749, 57 + 21 * sin(t * 7), 757, 0.17)
          rough(0, 158, 1007, 329, O, e(22.47, 23.17), -0.079)
        })
      if (sw > 0.45) {
        draw('M-548 313 Q-89 277 535 306', red, 12)
        clks(684, -253, 93, 7 * t, K, Y)
        calc(-666, 173, 0.88, 0.24 * sin(7 * t))
      }
    })
  })
  dot(960, 540, 34 * collapse, K)
}
function admin() {
  if (t < 20.24) work(t)
  if (t > 19.55 && t < 22.09) messages()
  if (t >= 22.09) track()
}
// Brand tile uses the exact viewBox of assets/brand/chaptos-mark.svg.
function mark(x, y, w, pose = 1, jaw = 1, rot = 0, wait = 0) {
  g(x, y, w / 40, rot, () => {
    c.translate(-20, -20)
    g(20, 20, pose, 0, () => box(0, 0, 35, 31, 9, Y, 2.4, K))
    for (let i of [-1, 1])
      g(20 + (5.4 + wait) * i, 16, 1, 0, () => dot(0, 0, 1.9, K), 1 - 0.85 * sin(PI * seg(43, 43.17)))
    if (jaw > 0) {
      c.setLineDash([max(0.02, 23 * jaw), 64])
      draw('M12 21.5c2.2 3.4 5 5 8.4 5 3.2 0 5.9-1.5 8-4.6', K, 2.4)
      c.setLineDash([])
    }
  })
}
function helper(x, y, w, happy = false) {
  g(x, y, w / 40, 0, () => {
    c.translate(-20, -20)
    draw(
      'M11.5 3.5h17a9 9 0 0 1 9 9v9.5a9 9 0 0 1-9 9H18.5l-7.2 6v-6.1a9 9 0 0 1-8.8-8.9v-9.5a9 9 0 0 1 9-9z',
      K,
      2.1,
      V,
    )
    if (happy) draw('M12.5 15.6q2.1-2.6 4.2 0M23.3 15.6q2.1-2.6 4.2 0', K, 2.1)
    else {
      dot(14.6, 14.6, 1.9)
      dot(25.4, 14.6, 1.9)
    }
    draw('M16.9 21.4q3.1 3.3 6.2 0', K, 2.15)
  })
}
function productCard(x, y, j) {
  let start = 28.37 + j * 0.305,
    u = pop(start, start + 0.456)
  if (u <= 0) return
  g(x, y + (1 - u) * (j > 1 ? 470 : -470), u, (1 - u) * (j % 2 ? 0.29 : -0.26), () => {
    const col = [B, A, M, Y][j]
    box(9, 13, 730, 307, 33, col, 3)
    box(0, 0, 730, 307, 33, '#fff', 3)
    g(-301, -90, 1, 0, () => {
      box(0, 0, 67, 67, 16, col)
      if (!j) draw('M-16 -13 H16 V15 H-16 Z M-16 -4 H16 M-9 -18 V-9 M8 -18 V-9', K, 4)
      if (j == 1) {
        box(0, 0, 31, 31, 6, null, 3)
        tick(0, 0, 14)
      }
      if (j == 2) text('$', 0, 0, 42, K, 2)
      if (j == 3) {
        dot(0, -8, 8, null, 3)
        draw('M-15 15 Q-14 0 0 0 Q15 0 15 15', K, 3)
      }
    })
    text(['Timeline', 'Tasks', 'Treasury', 'Attendance'][j], -246, -90, 43, K, 2, 'left')
    if (j === 0) {
      box(-251, 46, 146, 141, 18, B)
      text('OCT', -251, 10, 23, K, 4)
      text('18', -251, 73, 68)
      text('Rehearsal', -146, 17, 60, K, 0, 'left', -2)
      text('6 PM  ·  Studio B', -145, 85, 37, K, 3, 'left')
    } else if (j === 1) {
      for (let k = 0; k < 2; k++) {
        const y = 2 + k * 83,
          done = t > 29.58 + k * 0.37
        box(-301, y, 44, 44, 12, done ? M : P, 3)
        if (done) tick(-301, y, 21, green, e(29.58 + k * 0.37, 29.79 + k * 0.37))
        text(['Book venue', 'Sound setup'][k], -249, y, 38, K, 2, 'left')
        box(230, y, 169, 59, 34, k ? R : V)
        text(['Asha', 'Dev'][k], 230, y, 32, K, 2)
      }
    } else if (j === 2) {
      text('$701.00', -321, 15, 73, K, 0, 'left', -2)
      text('Expenses', 312, 21, 36, green, 2, 'right')
      let a = e(29.42, 30.31)
      box(0, 92, 642, 29, 14, '#f2eee5')
      for (let [k, l] of [
        [0, 317],
        [1, 121],
        [2, 183],
      ]) {
        let x = [-321, 6, 137][k]
        box(x + a * l * 0.5, 92, a * l, 28, 13, [M, '#69c5a1', green][k])
      }
    } else {
      let done = e(29.63, 30.42)
      text('Volunteer call', -321, 6, 45, K, 0, 'left', -1)
      for (let k = 0; k < 7; k++) dot(-293 + k * 39, 86, 14, k / 7 < done ? M : P, 2)
      const q = 1 - 0.08 * sin(PI * s(30.17, 30.41))
      g(190, 46, q, 0, () => {
        box(0, 0, 264, 106, 55, t < 30.37 ? K : M, 3)
        text(t < 30.37 ? 'I’m here' : 'Checked in', 0, 0, 35, t < 30.37 ? P : K, 2)
      })
      burst(190, 47, 198, seg(30.32, 30.74), green, 13)
    }
  })
}
function dashboard() {
  const a = s(28.15, 28.77),
    ex = s(30.66, 31.49)
  g(960, 540 + 55 * (1 - a), 0.74 + 0.26 * a + ex * 0.43, 0.045 * (1 - a), () => {
    box(0, 0, 1732 * a, 928 * a, 46, lerpColor(Y, '#fcf7ee', a), a * 4)
    if (a > 0.8) {
      alpha(s(0.8, 1, a), () => {
        mark(-695, -342, 90)
        text('ChaptOS', -622, -342, 70, K, 0, 'left', -3.8)
        box(-165, -339, 2, 68, 1, '#c5bba4')
        text('Cultural Society', -100, -339, 41, K, 2, 'left')
        box(597, -336, 307, 97, 55, '#fff', 3)
        helper(507, -332, 64)
        text('Ask Chapt', 633, -337, 36, K, 2)
      })
    }
    for (let j = 0; j < 4; j++) {
      let a = j % 2 ? 1 : -1,
        b = j < 2 ? -1 : 1
      productCard(a * (392 + 550 * ex), b * (170 + 598 * ex) + 58, j)
    }
  })
}
function answer() {
  let z = s(30.64, 31.25),
    off = s(33.33, 33.91)
  if (z <= 0) return
  dot(1470 - z * 510, 185 + z * 355, 1328 * z, V)
  g(960, 540 + 1060 * off, pop(30.74, 31.34) * (1 + 0.035 * (t - 31)), -0.08 * (1 - z), () => {
    card(1330, 670, 56, P, K, 5)
    helper(-510, -195 - 3 * sin(10 * t), 128, t > 32.21)
    text('Ask Chapt', -413, -198, 73, K, 0, 'left', -3.1)
    let qa = pop(31.03, 31.46)
    g(159, -42, qa, 0, () => {
      box(0, 0, 882, 144, 74, B)
      text('When’s rehearsal?', 0, 0, 73, K, 2, 'center', -3)
    })
    if (t < 31.96) {
      for (let i = 0; i < 3; i++) dot(-509 + i * 53, 171 + sin(t * 14 - i * 1.5) * 14, 13, purple)
    } else {
      g(0, 168, pop(31.95, 32.31), 0, () => {
        highlight(-67, 37, 782, 59, Y, s(32.22, 32.68))
        text('6 PM · Studio B', -546, 0, 110, K, 0, 'left', -4.1)
        box(439, 1, 241, 81, 42, V)
        text('Timeline', 439, 1, 38, purple, 2)
      })
    }
    glint(-727, 174, 55, K, t * 0.8)
    spark(665, -300, 91, purple, t * 0.6)
    arrow(-908, -142, 1, -0.67, K, e(31, 31.79))
  })
}
function palms() {
  const u = s(33.32, 33.94),
    contact = s(34.59, 35),
    hit = seg(35.001, 35.29)
  if (!u) return
  const r = 1370 * u
  c.save()
  dot(960, 540, r, null)
  c.clip()
  bg('#050505')
  g(960, 545, 1 + 0.1 * contact - 0.06 * (1 - u), 0, () => {
    for (let side of [-1, 1]) {
      const p = side * (lerp(596, 260, u) * (1 - contact) + 10 * sin(t * 6) * (1 - contact))
      g(p, 80 * (1 - contact), 1, -side * (1 - contact) * 0.24, () => {
        c.save()
        c.beginPath()
        c.moveTo(0, -940)
        c.lineTo(0, -114)
        c.lineTo(1, 68)
        c.lineTo(side * 12, 371)
        c.lineTo(side * 60, 845)
        c.lineTo(side * 1590, 934)
        c.lineTo(side * 1590, -940)
        c.closePath()
        c.clip()
        c.drawImage(im[149], -1472, -860, 2760, (2760 * im[149].height) / im[149].width)
        c.restore()
      })
    }
    let q = 1 - contact
    dot(0, -16, 36 * q, Y)
    if (t < 34.9) {
      alpha(q, () => {
        clockrim(0, -20, 145 + 16 * sin(t * 11), 1, (t - 33) * 1.9, Y)
        glint(-350, -358, 40, Y, t)
        glint(395, -312, 23, Y, -t)
      })
    }
  })
  burst(960, 433, 970, hit, Y, 36)
  c.restore()
}
function release() {
  if (t < 28.84) {
    let open = s(25.02, 25.83),
      close = s(26.57, 27.12),
      tile = s(26.61, 27.26),
      lock = s(27.01, 27.38),
      outro = s(28.12, 28.69)
    if (t < 27.13) {
      for (let j = 0; j < 13; j++) {
        let a = (j * T) / 13 + t * 0.4,
          b = open * (1 - close)
        if (j % 2 === 1) bead(13 * j, 960 + 867 * cos(a) * b, 540 + 497 * sin(a) * b, 80 * b)
        else
          dot(
            960 + 812 * cos(a) * b,
            540 + 461 * sin(a) * b,
            b * (38 + 33 * (1 + sin(j * 2))),
            colors[j % 6],
          )
      }
      g(960, 540, 1 - close, 0, () => {
        cascade('TOGETHER', 0, -10, 1561, 25.39, 0.396, K, 9, 0.033)
        if (t < 26.42) dot(0, -338 * open, 34 * (1 - e(25.42, 25.91)), K)
        highlight(-11, 148, 1145, 36, Y, e(25.78, 26.27))
        cut(306, -620 + 46 * open, 838 - 437 * open, 702 * open, 0.25)
        cut(311, 631, 820 - 460 * open, 572 * open, -0.096)
      })
    }
    if (t >= 26.56) {
      let x = 960 - 440 * lock,
        ww = 370 - 66 * lock
      g(960, 540, 1 - outro, 0, () => {
        mark(x - 960, 0, ww, tile, e(26.94, 27.31), -0.07 * (1 - tile), 18 * (1 - tile))
        if (t > 27.31)
          crop(-262 + e(27.31, 27.64) * 438, 0, e(27.31, 27.64) * 870, 330, 0, () =>
            label('ChaptOS', 150, 3, 826),
          )
        burst(x - 960, 0, 405, seg(26.65, 27.19), O, 17)
      })
    }
  }
  if (t >= 28.15 && t < 31.51) dashboard()
  if (t >= 30.64 && t < 33.95) answer()
  if (t >= 33.17) palms()
}
// III. All the hands are free. A one-beat montage inside one continuous zoom.
function carnival() {
  const a = e(35.015, 35.47),
    b = s(35.47, 36.04),
    cutaway = s(36.39, 36.91)
  if (t < 35.57) palms()
  if (t < 36.08) {
    g(960, 464 + 76 * a, a, 0.19 * (a - 1), () => {
      petal(0, 0, 1480, Y, 0.58 * t, 17)
      circ(im[81], 0, 0, 521, 0.5, 0.45, 1.16)
      for (let i = 0; i < 24; i++) {
        let theta = (i * T) / 24 + t * 0.44,
          rad = 595 + (i % 2) * 111
        bead(i + 517, cos(theta) * rad, sin(theta) * rad, 75 + (i % 2) * 12)
        glint(cos(theta) * 868, sin(theta) * 868, 32, inks[i % 5], theta)
      }
      g(0, 0, pop(35.035, 35.485), 0.42 * (t - 35.35), () => {
        cut(169, -31, 31, 914, 0.012)
        rough(0, 0, 1087, 1074, P, 1, -t, 10)
      })
      burst(0, 0, 1150, seg(35, 35.61), P, 44)
      scatter(seg(35, 35.98), 0, -72, 1035, 137, 15)
    })
    if (t < 35.32) burst(960, 463, 1080, seg(35.001, 35.3), Y, 37)
    if (t > 35.49) {
      g(2897 - b * 2950, 462, 1.53, -0.47 + b * 0.67, () => {
        cut(163, 0, 0, 1708, 0.01)
        cut(163, 903, 6, 1751, 0.03)
      })
    }
  }
  if (t > 35.82 && t < 36.94) {
    const v = s(35.82, 36.19)
    c.save()
    dot(959, 554, v * 1289, null)
    c.clip()
    bg(R)
    g(960, 540, 1 + 0.22 * (t - 36), 0.17 * (t - 36), () => {
      shot(im[202], 0, 0, 2330, 1570)
      dot(0, 0, 493, Y, 16, P)
      cut(205, 0, 0, 841, -(t - 35.9) * 1.5)
      rough(0, 0, 1110, 1106, P, e(35.97, 36.53), -0.08, 11)
      glint(-605, -213, 88, P, t)
      spark(565, 172, 99, Y, t)
      if (t > 36.34)
        g(0, 0, cutaway, -0.5 + 0.3 * cutaway, () => {
          dot(0, 0, 1414, lerpColor(Y, B, cutaway))
          cut(41, 0, 0, 715)
          burst(0, 0, 930, seg(36.42, 37.06), K)
        })
    })
    c.restore()
  }
  if (t > 36.75 && t < 37.92) {
    const u = s(36.75, 37.07)
    if (t >= 36.91) bg(B)
    g(960, 540, u, 0, () => {
      dot(0, 0, 1257, B)
      rhythm(-1080, 40, 391, blue, 136)
      petal(-13, 0, 545, Y, -t * 0.52)
      let pulse = 1 + 0.055 * cos((t - 37) * T * 4)
      cut(61, 0, 391, 431, 0.015)
      cut(50, 0, 112, 944 * pulse, -0.032 * sin(t * 11))
      for (let i = 0; i < 2; i++)
        burst(690 * i - 346, 202, 641, seg(36.99 + i * 0.2, 37.52 + i * 0.24), P, 14, 7 * i)
      glint(-703, -266, 68, K, -t)
      spark(626, -297, 87, red, t)
    })
  }
  if (t > 37.36 && t < 38.61) {
    let z = s(37.36, 37.82),
      z2 = s(37.8, 38.21)
    c.save()
    dot(867, 767 - z * 202, 1485 * z, null)
    c.clip()
    shot(clip(408, 37.37, 12, 0.58), 960, 540, 1920, 1080, 0.5, 0.34, 1 + 0.21 * (t - 37.35))
    petal(1000, 551, 603, V, t * 0.57, 12)
    dot(1000, 551, 481, O)
    for (let i = 0; i < 37; i++) {
      let a = (i * T) / 37 + 0.2 * t,
        u = 550 + 91 * sin(i + t * 11) ** 2
      line(1000 + cos(a) * 518, 479 + sin(a) * 518, 1000 + cos(a) * u, 479 + sin(a) * u, 12, Y)
    }
    for (let k = 0; k < 3; k++) cut(223, 997, 592 - 75 * z2, 1142 + 250 * z2, -0.104 + 0.2 * z2)
    cut(316, 61, 1191 - z * 290, 785, 0.16)
    cut(316, 1825, 1214 - z * 362, 691, -0.27, -1)
    scatter(seg(37.38, 38.58), 916, 376, 1052, 108, 27)
    c.restore()
  }
  if (t > 38.07) {
    let v = s(38.12, 38.55),
      leave = s(38.8, 39.24)
    if (t > 38.47) bg(Y)
    g(960, 540, v * (1 - leave * 0.86), -0.149 + 0.198 * v + leave * 0.22, () => {
      photo(89, -815, 4, 698, 867, -0.21)
      photo(77, 745, 5, 767, 877, 0.13)
      box(0, 0, 1332, 885, 0, P)
      shot(clip(804, 38.08, 48, 2.04), 0, -46, 1269, 730, 0.58, 0.45, 1.06)
      drawHeart(533, 354, 65, -0.16)
      smile(-558, 354, 63, 0.26)
      highlight(-18, 395, 520, 12, Y, e(38.49, 38.82))
      g(0, 369, 1, -0.024, () => label('all at once.', 0, 0, 428, K, 1, -0.014))
      spark(-649, -354, 90, red, t * 0.7)
      glint(619, -206, 81, O, -t)
    })
    alpha(0.89 * (1 - s(38.354, 38.54)) * s(38.275, 38.354), () => bg('#fff'))
  }
}
function closing() {
  const settle = s(39.11, 40.17),
    disperse = s(41.14, 41.97)
  if (t < 39.28) carnival()
  else bg(P)
  const wave = s(38.66, 39.38)
  if (t < 39.42) {
    c.save()
    c.beginPath()
    c.rect(0, 0, 1920, 1080)
    c.arc(960, 540, 1160 * (1 - wave), 0, T, true)
    c.fillStyle = P
    c.fill('evenodd')
    c.restore()
  }
  if (t < 42.01) {
    let zoom = 1 + 0.03 * (t - 40.3)
    const ink = s(39.65, 40.23) * (1 - s(41.12, 41.6))
    g(960, 540, zoom, 0, () => {
      alpha(ink, () => {
        label('TIME', 0, -239, 940, K)
        label('MULTIPLIES', 0, 198, 1690, K)
      })
      for (let j = 0; j < 600; j++) {
        let row = floor(j / 60),
          k = j % 60,
          rr = 179 + 52 * row + 159 * rand(j),
          a = (k * T) / 60 + (t - 38.7) * (0.71 + row * 0.025) + row * 0.29
        rr += 1402 * (1 - wave) ** 1.35
        let w = 0.57 + 0.88 * rand(j + 142)
        let startx = rr * 1.3 * cos(a),
          starty = rr * sin(a),
          r = (38 + row * 1.93) * w
        let [xx, yy, rrr] = final[(j * 137) % 600]
        let u = s(39.03 + rand(j + 31) * 0.32, 40.12 + rand(j + 4) * 0.17)
        let exit = s(41.16 + rand(j) * 0.23, 41.97)
        let px = lerp(startx, xx - 960, u),
          py = lerp(starty, yy - 540, u)
        let rad = lerp(r, rrr * (0.81 + rand(j) * 0.23), u) * (1 - exit)
        const ang = exit * (1.7 + rand(j) * 0.82)
        const x = (px * cos(ang) - py * sin(ang)) * (1 - exit) + (j % 2 ? 51 : -51) * exit
        const y = (py * cos(ang) + px * sin(ang)) * (1 - exit) - 38 * exit
        bead(j, x, y, rad)
      }
      if (t > 39.76) {
        const r = pop(39.79, 40.32) * (1 - disperse)
        glint(-643, -242, r * 95, K, PI * 0.07 + 0.43 * (t - 40))
        spark(620, -229, r * 101, red, -t * 0.81)
        highlight(163, 394, 1228, 25, Y, e(40.13, 40.73) * (1 - disperse), -0.026)
      }
    })
  }
  if (t > 41.45) {
    const a = s(41.59, 42.06),
      lock = s(42.01, 42.44)
    let x = 960 - 466 * lock,
      y = 537 - 102 * lock
    mark(x, y, (373 - 53 * lock) * a, pop(41.86, 42.27), e(41.82, 42.23), -0.111 * (1 - a), 6 * (1 - a))
    if (t > 42.41) {
      const w = e(42.41, 42.82)
      crop(703 + 474 * w, 436, 957 * w, 296, 0, () => label('ChaptOS', 1154, 437, 912))
      const y = 695 + 65 * (1 - e(42.82, 43.25))
      highlight(1177, y + 41, 408, 40, Y, e(43.44, 44.17))
      alpha(e(42.79, 43.2), () => label('Make time together.', 960, y, 931, K, 0, -0.039))
      alpha(e(43.23, 43.75), () => text('chaptos.com', 960, 887, 45, K, 4, 'center', 1))
    }
  }
}
function finale() {
  if (t < 38.66) carnival()
  else closing()
}
const files = [
  [0, 6.85, [168, 124, 223, 50, 251, 238, 164, 31], []],
  [6.8, 12, [76], [41, 164]],
  [11.6, 14.1, [], [168, 251, 124, 123, 238]],
  [13.3, 25.3, [188], [16, 39, 275, 164]],
  [24.7, 35.1, [149], [306, 311]],
  [34.7, 42.3, [149, 202, 81, 89, 77], [169, 205, 223, 41, 50, 61, 163, 316]],
]
async function prep(lo, hi) {
  let names = new Set()
  for (let [a, b, v, s] of files)
    if (hi >= a && lo < b) {
      v.forEach((i) => names.add('' + i))
      s.forEach((i) => names.add('s' + i))
    }
  for (let i of names) {
    let sub = i.startsWith('s')
    im[i] = await loadImage('media/' + (sub ? 'sub' + i.slice(1) + '.png' : i + '.jpg'))
  }
}
const shots = [
  [24, 6.89, 9, 0.6, 7.61],
  [216, 7.5, 36, 0.96, 9.96],
  [495, 14, 33, 0.78, 16.13],
  [528, 16, 18, 0.45, 18.17],
  [576, 19.8, 24, 0.61, 22.1],
  [804, 38.08, 48, 2.04, 39.14],
  [408, 37.37, 12, 0.58, 38.6],
]
async function frame(time) {
  t = time
  f = Math.round(t * 60)
  for (let [id, a, n, r, b] of shots)
    if (t >= a - 0.05 && t < b) {
      const k = 1 + min(n - 1, floor(max(0, t - a) * 24 * r))
      for (let j = max(1, k - 1); j <= min(n, k + 1); j++) {
        const key = id + '-' + j
        if (!movie[key])
          movie[key] = await loadImage(
            '/tmp/tmx/vframes/' + id + '-' + String(j).padStart(2, '0') + '.jpg',
          )
      }
      for (const key of Object.keys(movie))
        if (key.startsWith(id + '-') && +key.split('-')[1] < k - 1) delete movie[key]
    }
  c.save()
  c.resetTransform()
  c.lineJoin = 'round'
  c.lineCap = 'round'
  c.imageSmoothingQuality = 'high'
  bg(P)
  if (t < 6.84) opening()
  else if (t < 14) humanity()
  else if (t < 25) admin()
  else if (t < 35) release()
  else finale()
  c.restore()
}
if (mode === 'sheet') {
  const list = arg.includes(',')
    ? arg.split(',').map(Number)
    : Array.from({ length: 45 }, (_, i) => i + 0.35)
  await prep(min(...list), max(...list))
  const col = +process.env.COLS || 4,
    w = +process.env.WIDTH || 416,
    h = (w * 9) / 16
  const board = createCanvas(col * w, Math.ceil(list.length / col) * h),
    d = board.getContext('2d')
  for (let [i, sec] of list.entries()) {
    await frame(sec)
    let x = (i % col) * w,
      y = floor(i / col) * h
    d.drawImage(cv, x, y, w, h)
    d.fillStyle = '#161616'
    d.fillRect(x, y, 41, 15)
    d.font = '12px TMMono'
    d.fillStyle = 'white'
    d.fillText(sec.toFixed(2), x + 1, y + 12)
  }
  fs.writeFileSync('/tmp/tmx/sheet.jpg', board.toBuffer('image/jpeg', 90))
} else if (mode === 'still') {
  await prep(+arg, +arg)
  await frame(+arg)
  fs.writeFileSync(process.env.DEST || '/tmp/tmx/still.jpg', cv.toBuffer('image/jpeg', 96))
} else if (mode === 'movie') {
  await prep(+arg, +last)
  for (let i = Math.round(+arg * fps); i < Math.round(+last * fps); i++) {
    await frame(i / fps)
    if (!process.stdout.write(cv.data())) await once(process.stdout, 'drain')
    if (i % fps == 0) console.error('render', i / fps, Math.round(process.memoryUsage().rss / 1048576))
  }
}
