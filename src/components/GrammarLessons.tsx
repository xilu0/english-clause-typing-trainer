import { useRef, useState } from 'react'
import { ChevronDown, Search } from 'lucide-react'
import grammar from '../data/grammar.json'
import { searchGrammar } from '../grammar'

const { categories, lessons } = grammar
type Lesson = (typeof lessons)[number]

function LessonCheck({ check }: { check: Lesson['check'] }) {
  const [choice, setChoice] = useState<number | null>(null)
  const [submitted, setSubmitted] = useState(false)
  const firstOption = useRef<HTMLInputElement>(null)
  const correct = choice === check.answer

  return (
    <section className="grammar-check" aria-labelledby="grammar-check-title">
      <h3 id="grammar-check-title">小测验</h3>
      <p className="grammar-entry" lang="en">{check.entry}</p>
      <form
        onSubmit={(event) => {
          event.preventDefault()
          if (choice !== null && !submitted) setSubmitted(true)
        }}
      >
        <fieldset disabled={submitted}>
          <legend>
            {check.questionZh}
            {check.question && <small lang="en">{check.question}</small>}
          </legend>
          {check.options.map((option, index) => (
            <label className="grammar-option" key={option} lang="en">
              <input
                ref={index === 0 ? firstOption : undefined}
                type="radio"
                name="grammar-answer"
                checked={choice === index}
                onChange={() => setChoice(index)}
              />
              {option}
            </label>
          ))}
        </fieldset>
        <div role="status" aria-atomic="true">
          {submitted && (
            <div className="grammar-feedback" data-correct={correct}>
              <strong>{correct ? '回答正确' : '回答有误'}</strong>
              <p>{check.feedbackZh}</p>
              {check.feedback && <p lang="en">{check.feedback}</p>}
            </div>
          )}
        </div>
        <button
          className="grammar-action"
          type={submitted ? 'button' : 'submit'}
          disabled={choice === null}
          onClick={(event) => {
            if (!submitted) return
            event.preventDefault()
            setSubmitted(false)
            setChoice(null)
            requestAnimationFrame(() => firstOption.current?.focus())
          }}
        >
          {submitted ? '再试一次' : '提交答案'}
        </button>
      </form>
    </section>
  )
}

function LessonContent({ lesson, onPractice }: { lesson: Lesson; onPractice: (id: string) => void }) {
  return (
    <article className="panel grammar-content" aria-labelledby="grammar-lesson-title">
      <div className="grammar-heading">
        <h2 id="grammar-lesson-title" tabIndex={-1}>{lesson.titleZh}</h2>
        <button type="button" className="grammar-action" onClick={() => onPractice(lesson.practiceModuleId)}>
          开始专项练习
        </button>
      </div>
      <p className="grammar-subtitle" lang="en">{lesson.title}</p>
      <p>{lesson.explanationZh}</p>
      {lesson.explanation && (
        <details>
          <summary>查看英文解释</summary>
          <p lang="en">{lesson.explanation}</p>
        </details>
      )}
      {lesson.patterns.map((pattern, index) => (
        <section className="grammar-pattern" key={pattern.name}>
          <h3><span aria-hidden="true">{index + 1}</span>{pattern.name}</h3>
          <p className="grammar-formula">{pattern.formula}</p>
          <p>{pattern.note}</p>
          {pattern.examples.map(({ sentence, translation, emphasis }) => {
            const start = sentence.indexOf(emphasis)
            return (
              <div className="grammar-example" key={sentence}>
                <p lang="en">
                  {sentence.slice(0, start)}
                  <strong>{emphasis}</strong>
                  {sentence.slice(start + emphasis.length)}
                </p>
                <p>{translation}</p>
              </div>
            )
          })}
          {'entry' in pattern && (
            <details>
              <summary>查看词典用法</summary>
              <p lang="en">{pattern.entry}</p>
              <p lang="en">{pattern.guide}</p>
            </details>
          )}
        </section>
      ))}
      {lesson.comparison && (
        <table className="grammar-comparison">
          <caption>用法对比</caption>
          <thead>
            <tr><th>关注点</th><th>句型</th><th>示例</th></tr>
          </thead>
          <tbody>
            {lesson.comparison.map((row) => (
              <tr key={row.focus}>
                <th scope="row">{row.focus}</th>
                <td>{row.pattern}</td>
                <td lang="en">{row.example}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <LessonCheck check={lesson.check} />
    </article>
  )
}

export default function GrammarLessons({ active, onPractice }: {
  active: boolean
  onPractice: (id: string) => void
}) {
  const [expanded, setExpanded] = useState<string | null>(categories[0].id)
  const [query, setQuery] = useState('')
  const [selectedId, setSelectedId] = useState(lessons[0].id)
  const [searchSelection, setSearchSelection] = useState<string | null>(null)
  const [menuOpen, setMenuOpen] = useState(false)
  if (!active) return null

  const searching = Boolean(query.trim())
  const visible = searchGrammar(lessons, query)
  const currentId = searching ? searchSelection : selectedId
  const current = visible.find((lesson) => lesson.id === currentId) ?? visible[0]

  function select(lesson: Lesson) {
    setSelectedId(lesson.id)
    setSearchSelection(lesson.id)
    setExpanded(lesson.categoryId)
    setMenuOpen(false)
    requestAnimationFrame(() => {
      const heading = document.getElementById('grammar-lesson-title')
      heading?.focus({ preventScroll: true })
      heading?.scrollIntoView({ block: 'start' })
    })
  }

  function lessonList(items: Lesson[]) {
    return (
      <ul className="grammar-lessons">
        {items.map((lesson) => (
          <li key={lesson.id}>
            <button
              type="button"
              aria-current={lesson.id === current?.id ? 'true' : undefined}
              onClick={() => select(lesson)}
            >
              {lesson.titleZh}
              {searching && <small lang="en">{lesson.title}</small>}
            </button>
          </li>
        ))}
      </ul>
    )
  }

  return (
    <div className="grammar-layout">
      <section className="panel grammar-browser" aria-label="概念目录">
        <h2>概念目录</h2>
        <button
          type="button"
          className="grammar-menu-toggle"
          aria-controls="grammar-menu"
          aria-expanded={menuOpen}
          onClick={() => setMenuOpen(!menuOpen)}
        >
          概念目录
          <ChevronDown size={18} />
        </button>
        <div id="grammar-menu" className={menuOpen ? 'open' : ''}>
          <label className="grammar-search">
            搜索概念或句型
            <span>
              <Search size={16} aria-hidden="true" />
              <input
                type="search"
                placeholder="例如 so…that、倒装、adj."
                value={query}
                onChange={(event) => {
                  setQuery(event.target.value)
                  setSearchSelection(null)
                }}
              />
            </span>
          </label>
          <p className="grammar-results" role="status">
            {searching && (visible.length ? `找到 ${visible.length} 个概念` : '未找到概念，请试试其他词。')}
          </p>
          <div className="grammar-groups">
            {searching ? lessonList(visible) : categories.map((category) => {
              const items = lessons.filter((lesson) => lesson.categoryId === category.id)
              const open = expanded === category.id
              return (
                <div key={category.id}>
                  <button
                    type="button"
                    className="grammar-group"
                    aria-expanded={open}
                    onClick={() => setExpanded(open ? null : category.id)}
                  >
                    {category.titleZh}
                    <small>{items.length}</small>
                    <ChevronDown size={16} />
                  </button>
                  {open && lessonList(items)}
                </div>
              )
            })}
          </div>
        </div>
      </section>
      {current && <LessonContent key={current.id} lesson={current} onPractice={onPractice} />}
    </div>
  )
}
