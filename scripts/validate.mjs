import fs from 'node:fs'
import Ajv from 'ajv'
const read = (name) =>
  JSON.parse(
    fs.readFileSync(new URL('../src/data/' + name, import.meta.url), 'utf8'),
  )
const data = read('curriculum.json')
const validate = new Ajv({ allErrors: true }).compile(
  read('curriculum.schema.json'),
)
if (!validate(data)) throw Error(JSON.stringify(validate.errors, null, 2))
const ids = new Set()
function checkId(id) {
  if (ids.has(id)) throw Error('Duplicate ID: ' + id)
  ids.add(id)
}
for (const module of data.modules) {
  checkId(module.id)
  for (const item of module.items) {
    checkId(item.id)
    if (item.chunks.map((c) => c.phrase).join(' ') !== item.text)
      throw Error('Chunk mismatch: ' + item.id)
    const words = item.text.toLowerCase().match(/[a-z]+(?:'[a-z]+)*/g) ?? []
    if (item.recallBlanks.some((w) => !words.includes(w.toLowerCase())))
      throw Error('Unknown recall word: ' + item.id)
  }
}
console.log(
  'Validated ' +
    data.modules.length +
    ' modules and ' +
    data.modules.flatMap((m) => m.items).length +
    ' exercises.',
)
