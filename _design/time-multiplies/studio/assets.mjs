// Build the motion project’s source plates and soft alpha mattes.
import { execFileSync } from 'node:child_process'
import { readFileSync, writeFileSync, existsSync } from 'node:fs'
import sharp from 'sharp'
import * as ort from 'onnxruntime-node'
const source = JSON.parse(readFileSync('studio/catalog.json')),
  selected = JSON.parse(readFileSync('studio/selection.json'))
const session = await ort.InferenceSession.create('/tmp/tmx/isnet.onnx', { intraOpNumThreads: 4 })
async function run(i) {
  const file = 'media/' + i + '.jpg',
    mask = 'media/a' + i + '.png'
  if (!existsSync(file)) {
    const u =
      'https://images.unsplash.com/' +
      source[i].img +
      '?w=' +
      (selected.hero.includes(i) ? 2240 : 640) +
      '&q=91&fit=max'
    const b = execFileSync('curl', ['-sfL', '--max-time', '45', '--retry', '2', u], {
      maxBuffer: 12000000,
    })
    await sharp(b)
      .rotate()
      .resize({ height: 2000, withoutEnlargement: true })
      .jpeg({ quality: 93 })
      .toFile(file)
  }
  if (!selected.matte.includes(i) || existsSync(mask)) return
  const W = 1024,
    l = W * W,
    d = await sharp(file)
      .resize(W, W, { fit: 'fill' })
      .removeAlpha()
      .toColourspace('srgb')
      .raw()
      .toBuffer()
  const im = new Float32Array(l * 3)
  for (let k = 0; k < l; k++) for (let j = 0; j < 3; j++) im[k + l * j] = d[k * 3 + j] / 255 - 0.5
  const out = (
    await session.run({ [session.inputNames[0]]: new ort.Tensor('float32', im, [1, 3, W, W]) })
  )[session.outputNames[0]].data
  const alpha = Buffer.alloc(l)
  for (let k = 0; k < l; k++) alpha[k] = Math.max(0, Math.min(255, Math.round(281 * (out[k] - 0.04))))
  await sharp(alpha, { raw: { width: W, height: W, channels: 1 } })
    .greyscale()
    .png()
    .toFile(mask)
}
let list = [...new Set([...selected.matte, ...selected.hero, ...selected.small])]
for (let i of list) {
  try {
    await run(i)
    console.log(i)
  } catch (e) {
    console.warn('error', i, e.message)
  }
}
