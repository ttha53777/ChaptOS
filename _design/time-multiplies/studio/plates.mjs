import sharp from 'sharp'
import { createCanvas, loadImage } from '@napi-rs/canvas'
import fs from 'node:fs'
import { execFileSync } from 'node:child_process'
const { matte, small, hero } = JSON.parse(fs.readFileSync('studio/selection.json'))
const cv = createCanvas(1540, Math.ceil(matte.length / 8) * 195),
  ctx = cv.getContext('2d')
ctx.fillStyle = '#d5c5fc'
ctx.fillRect(0, 0, cv.width, cv.height)
for (const [j, i] of matte.entries()) {
  let m = 'media/a' + i + '.png',
    outfile = 'media/sub' + i + '.png'
  if (!fs.existsSync(m)) continue
  if (!fs.existsSync(outfile)) {
    const { data, info } = await sharp('media/' + i + '.jpg')
      .resize(1620, 1620, { fit: 'inside', withoutEnlargement: true })
      .removeAlpha()
      .toColourspace('srgb')
      .raw()
      .toBuffer({ resolveWithObject: true })
    const { width, height } = info
    const alpha = await sharp(m).resize(width, height, { fit: 'fill' }).greyscale().raw().toBuffer()
    let a = width,
      b = height,
      r = 0,
      e = 0
    for (let y = 0; y < height; y++)
      for (let x = 0; x < width; x++) {
        if (alpha[x + y * width] > 100) {
          a = Math.min(a, x)
          b = Math.min(b, y)
          r = Math.max(r, x)
          e = Math.max(e, y)
        }
      }
    if (a > r) continue
    const buf = await sharp(data, { raw: info })
      .joinChannel(alpha, { raw: { width, height, channels: 1 } })
      .png()
      .toBuffer()
    await sharp(buf)
      .extract({ left: a, top: b, width: r - a + 1, height: e - b + 1 })
      .png()
      .toFile(outfile)
  }
  let im = await loadImage(outfile),
    s = Math.min(180 / im.width, 173 / im.height),
    x = (j % 8) * 192,
    y = Math.floor(j / 8) * 195
  ctx.drawImage(im, x + 96 - (im.width * s) / 2, y + 10, im.width * s, im.height * s)
  ctx.fillStyle = 'black'
  ctx.font = 'bold 16px Arial'
  ctx.fillText('' + i, x + 2, y + 190)
}
fs.writeFileSync('/tmp/tmx/mattes.jpg', cv.toBuffer('image/jpeg', 90))
const ids = [...new Set([...hero, ...small, ...matte])].filter((x) =>
  fs.existsSync('media/' + x + '.jpg'),
)
const atlas = createCanvas(1920, Math.ceil(ids.length / 12) * 160),
  c = atlas.getContext('2d')
for (const [k, i] of ids.entries()) {
  let b = await sharp('media/' + i + '.jpg')
    .resize(160, 160, { position: 'attention' })
    .jpeg()
    .toBuffer()
  let im = await loadImage(b),
    x = (k % 12) * 160,
    y = Math.floor(k / 12) * 160
  c.save()
  c.beginPath()
  c.arc(x + 80, y + 80, 80, 0, Math.PI * 2)
  c.clip()
  c.drawImage(im, x, y)
  c.restore()
}
fs.writeFileSync('media/atlas.png', atlas.toBuffer('image/png'))
fs.writeFileSync('media/ids.json', JSON.stringify(ids))
