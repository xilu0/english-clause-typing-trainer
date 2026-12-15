type SearchableLesson = {
  title: string
  titleZh: string
  labels: string[]
  patterns: { name: string; formula: string }[]
}

function normalize(value: string) {
  return value
    .toLowerCase()
    .trim()
    .replace(/\s*(?:…+|\.{2,})\s*/g, '…')
    .replace(/\s+/g, ' ')
}

export function searchGrammar<T extends SearchableLesson>(lessons: T[], query: string): T[] {
  const search = normalize(query)
  if (!search) return lessons

  const exact: T[] = []
  const partial: T[] = []
  for (const lesson of lessons) {
    const names = [lesson.title, lesson.titleZh, ...lesson.labels].map(normalize)
    if (names.includes(search)) {
      exact.push(lesson)
      continue
    }
    // Match dictionary abbreviations as whole labels, so v. excludes adv.
    if (/^[a-z]+\.$/.test(search)) continue
    const patterns = lesson.patterns.flatMap(({ name, formula }) => [name, formula])
    if (names.some((name) => name.includes(search)) ||
        patterns.some((pattern) => normalize(pattern).includes(search))) {
      partial.push(lesson)
    }
  }
  return [...exact, ...partial]
}
