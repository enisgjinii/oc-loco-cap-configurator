// Placeholder vector artwork for the side embroidery options.
// Swap `draw` for real embroidery PNGs from the OC LOCO team: the rest of the app only needs a canvas.

const SANS = '800 {s}px "Inter Variable", Inter, system-ui, sans-serif'
const BLACKLETTER = '700 {s}px "UnifrakturCook", serif'

const CREAM = '#f1e8d6'
const ORANGE = '#e8742a'
const GREEN = '#2f8f4e'
const RED = '#c8362f'
const TEAL = '#2a9d9a'
const YELLOW = '#f2b632'

const text = (c, s, x, y, size, color, font = SANS, spacing = '0px') => {
  c.fillStyle = color
  c.font = font.replace('{s}', size)
  c.letterSpacing = spacing
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  c.fillText(s, x, y)
  c.letterSpacing = '0px'
}
const dot = (c, x, y, r, color) => {
  c.fillStyle = color
  c.beginPath()
  c.arc(x, y, r, 0, Math.PI * 2)
  c.fill()
}
const leaf = (c, x, y) => {
  c.fillStyle = GREEN
  c.beginPath()
  c.ellipse(x, y, 12, 6, -0.5, 0, Math.PI * 2)
  c.fill()
}
const crest = (c, letter, name) => {
  c.strokeStyle = CREAM
  c.lineWidth = 4
  c.beginPath()
  c.arc(50, 40, 27, 0, Math.PI * 2)
  c.stroke()
  text(c, letter, 50, 42, 36, ORANGE)
  text(c, name, 50, 82, name.length > 9 ? 12 : 14, CREAM, SANS, '0.5px')
}

export const EMBLEMS = {
  hecho: (c) => {
    text(c, 'HECHO EN', 50, 30, 14, CREAM, SANS, '1px')
    text(c, 'MÉXICO', 50, 52, 25, CREAM)
    ;[GREEN, CREAM, RED].forEach((col, i) => {
      c.fillStyle = col
      c.fillRect(22 + i * 19, 70, 19, 8)
    })
  },
  serape: (c) => {
    c.save()
    c.beginPath()
    c.roundRect(14, 26, 72, 48, 5)
    c.clip()
    ;[RED, ORANGE, YELLOW, TEAL, CREAM, RED, GREEN, ORANGE, YELLOW].forEach((col, i) => {
      c.fillStyle = col
      c.fillRect(14 + i * 8, 26, 8, 48)
    })
    c.restore()
    c.strokeStyle = CREAM
    c.lineWidth = 3
    c.beginPath()
    c.roundRect(14, 26, 72, 48, 5)
    c.stroke()
  },
  oranges: (c) => {
    dot(c, 36, 58, 20, ORANGE)
    dot(c, 66, 52, 17, '#f08a3c')
    leaf(c, 50, 30)
    leaf(c, 62, 31)
  },
  orange: (c) => {
    dot(c, 50, 56, 27, ORANGE)
    dot(c, 41, 46, 7, 'rgba(255,255,255,.28)')
    leaf(c, 52, 26)
  },
  anaheim: (c) => crest(c, 'A', 'ANAHEIM'),
  santaana: (c) => crest(c, 'S', 'SANTA ANA'),
  buenapark: (c) => crest(c, 'B', 'BUENA PARK'),
  fullerton: (c) => crest(c, 'F', 'FULLERTON'),
}

/** Square canvas with the emblem centred; transparent unless `bg` is given. */
export function emblemCanvas(id, size, bg) {
  const cv = document.createElement('canvas')
  cv.width = cv.height = size
  const c = cv.getContext('2d')
  if (bg) {
    c.fillStyle = bg
    c.fillRect(0, 0, size, size)
  }
  if (id !== 'none' && EMBLEMS[id]) {
    c.save()
    c.scale(size / 100, size / 100)
    EMBLEMS[id](c)
    c.restore()
  }
  return cv
}

/** Front crown logo ("orange LOCO county"). */
export function frontCanvas() {
  const cv = document.createElement('canvas')
  cv.width = 1000
  cv.height = 650
  const c = cv.getContext('2d')
  text(c, 'orange', 500, 115, 78, CREAM, BLACKLETTER)
  ;[
    ['L', CREAM],
    ['O', GREEN],
    ['C', CREAM],
    ['O', RED],
  ].forEach(([ch, col], i) => text(c, ch, 235 + i * 175, 330, 215, col, BLACKLETTER))
  text(c, 'county', 500, 550, 78, CREAM, BLACKLETTER)
  text(c, '★', 105, 330, 52, CREAM, '400 {s}px serif')
  text(c, '★', 895, 330, 52, CREAM, '400 {s}px serif')
  return cv
}
