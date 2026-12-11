import fs from 'node:fs'
import Ajv from 'ajv'
const read = (name) =>
  JSON.parse(
    fs.readFileSync(new URL('../src/data/' + name, import.meta.url), 'utf8'),
  )
const { modules: modulePaths, ...metadata } = read('curriculum.json')
const modulePathPattern = /^(?:[a-z0-9-]+\/)+[a-z0-9-]+\.json$/
if (!Array.isArray(modulePaths) || modulePaths.some((path) => (
  typeof path !== 'string' || !modulePathPattern.test(path)
))) {
  throw Error('Expected a list of module paths in curriculum.json')
}
const data = {
  ...metadata,
  modules: modulePaths.map((path) => read('curriculum/' + path)),
}
const ajv = new Ajv({ allErrors: true })
function checkSchema(data, name) {
  const validate = ajv.compile(read(name))
  if (!validate(data)) throw Error(name + ': ' + JSON.stringify(validate.errors, null, 2))
}
checkSchema(data, 'curriculum.schema.json')
const categoryFolders = new Map()
function checkCategories(categories, parent = '') {
  for (const { id, children = [] } of categories) {
    if (categoryFolders.has(id)) throw Error('Duplicate category ID: ' + id)
    const folder = parent + id + '/'
    categoryFolders.set(id, folder)
    checkCategories(children, folder)
  }
}
checkCategories(data.categories)

const ids = new Set()
function checkId(id) {
  if (ids.has(id)) throw Error('Duplicate ID: ' + id)
  ids.add(id)
}
for (const [index, module] of data.modules.entries()) {
  checkId(module.id)
  const folder = categoryFolders.get(module.categoryId)
  if (!folder)
    throw Error('Unknown category ID for ' + module.id + ': ' + module.categoryId)
  const expectedPath = folder + module.id + '.json'
  if (modulePaths[index] !== expectedPath)
    throw Error('Expected module file at ' + expectedPath + ', found ' + modulePaths[index])
  for (const item of module.items) {
    checkId(item.id)
    if (item.chunks.map((c) => c.phrase).join(' ') !== item.text)
      throw Error('Chunk mismatch: ' + item.id)
    const words = item.text.toLowerCase().match(/[a-z]+(?:'[a-z]+)*/g) ?? []
    if (item.recallBlanks.some((w) => !words.includes(w.toLowerCase())))
      throw Error('Unknown recall word: ' + item.id)
  }
}
const grammar = read('grammar.json')
checkSchema(grammar, 'grammar.schema.json')
const levelCounts = new Map()
for (const lesson of grammar.lessons) {
  checkId(lesson.id)
  levelCounts.set(lesson.level, (levelCounts.get(lesson.level) ?? 0) + 1)
  if (lesson.check.answer >= lesson.check.options.length)
    throw Error('Invalid grammar answer: ' + lesson.id)
}
for (const level of ['A1', 'A2', 'B1', 'B2', 'C1', 'C2']) {
  if (levelCounts.get(level) !== 2)
    throw Error('Expected two grammar lessons at level ' + level)
}
console.log(
  'Validated ' +
    data.modules.length +
    ' modules and ' +
    data.modules.flatMap((m) => m.items).length +
    ' exercises, and ' +
    grammar.lessons.length +
    ' grammar lessons.',
)
