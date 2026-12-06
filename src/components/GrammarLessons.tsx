import { useRef, useState } from 'react'
import { Search } from 'lucide-react'
import grammar from '../data/grammar.json'

const { lessons } = grammar
const levels = [...new Set(lessons.map((lesson) => lesson.level))].sort()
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
          <legend lang="en">{check.question}</legend>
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
              <p lang="en">{check.feedback}</p>
              <details>
                <summary>查看中文解析</summary>
                <p>{check.feedbackZh}</p>
              </details>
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

function LessonContent({ lesson }: { lesson: Lesson }) {
  const { example } = lesson
  return (
    <article className="panel grammar-content" aria-labelledby="grammar-lesson-title">
      <p className="grammar-level">{lesson.level}</p>
      <h2 id="grammar-lesson-title" lang="en">{lesson.title}</h2>
      <p className="grammar-title-zh">{lesson.titleZh}</p>
      <p lang="en">{lesson.explanation}</p>
      <section className="grammar-example" aria-labelledby="grammar-example-title">
        <h3 id="grammar-example-title">词条示例</h3>
        <p className="grammar-entry" lang="en">{example.entry}</p>
        <p className="grammar-sentence" lang="en">{example.sentence}</p>
        <p lang="en">{example.guide}</p>
      </section>
      <details className="grammar-chinese">
        <summary>查看中文解释和例句翻译</summary>
        <p>{lesson.explanationZh}</p>
        <p>{example.translation}</p>
        <p>{example.guideZh}</p>
      </details>
      <LessonCheck check={lesson.check} />
    </article>
  )
}

export function GrammarLessons({ active }: { active: boolean }) {
  const [level, setLevel] = useState('A1')
  const [query, setQuery] = useState('')
  const [selectedId, setSelectedId] = useState<string | null>(null)
  if (!active) return null

  const search = query.trim().toLowerCase()
  const visible = search
    ? lessons.filter((lesson) =>
        [lesson.title, lesson.titleZh, ...lesson.labels].some((term) =>
          term.toLowerCase().includes(search),
        ),
      )
    : lessons.filter((lesson) => lesson.level === level)
  const current = visible.find((lesson) => lesson.id === selectedId) ?? visible[0]

  return (
    <div className="grammar-layout">
      <section className="panel grammar-browser" aria-labelledby="grammar-browser-title">
        <h2 id="grammar-browser-title">选择课程</h2>
        <p>不同词典使用的标签和缩写可能不同。</p>
        <label className="grammar-search">
          搜索所有级别
          <span>
            <Search size={16} aria-hidden="true" />
            <input
              type="search"
              placeholder="例如 det. 或 倒装"
              value={query}
              onChange={(event) => {
                setQuery(event.target.value)
                setSelectedId(null)
              }}
            />
          </span>
        </label>
        <div className="grammar-levels" role="group" aria-label="课程级别">
          {levels.map((option) => (
            <button
              key={option}
              type="button"
              aria-pressed={!search && level === option}
              onClick={() => {
                if (search || option !== level) setSelectedId(null)
                setQuery('')
                setLevel(option)
              }}
            >
              {option}
            </button>
          ))}
        </div>
        <p className="grammar-results" role="status">
          {search && (visible.length ? `找到 ${visible.length} 课` : '未找到课程。请试试其他词。')}
        </p>
        <ul className="grammar-lessons">
          {visible.map((lesson) => (
            <li key={lesson.id}>
              <button
                type="button"
                aria-current={lesson.id === current?.id ? 'true' : undefined}
                onClick={() => setSelectedId(lesson.id)}
              >
                <span className="grammar-level">{lesson.level}</span>
                <span>
                  <strong lang="en">{lesson.title}</strong>
                  <small>{lesson.titleZh}</small>
                </span>
              </button>
            </li>
          ))}
        </ul>
      </section>
      {current && <LessonContent key={current.id} lesson={current} />}
    </div>
  )
}
