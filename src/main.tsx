import { lazy, Suspense, useEffect, useId, useMemo, useRef, useState, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import {
  AudioLines,
  BookOpen,
  ChartNoAxesColumnIncreasing,
  Check,
  ChevronRight,
  CircleCheck,
  Clock3,
  Command,
  Crosshair,
  Download,
  Eye,
  Gauge,
  Focus,
  Github,
  Headphones,
  Info,
  Keyboard as Keys,
  Layers3,
  ListFilter,
  MessagesSquare,
  Monitor,
  Music2,
  PanelLeft,
  RotateCcw,
  Settings2,
  Share2,
  SlidersHorizontal,
  Sparkles,
  Upload,
  Volume2,
  X,
} from 'lucide-react'
import curriculum, { songModule } from './data/curriculum'
import {
  accuracy,
  blanks,
  checkpointFocus,
  emptyPracticeMetrics,
  focusCheckpointAt,
  focusMinutes,
  freshDraft,
  initial,
  input,
  parseBackup,
  practiceAccuracy,
  reviewQueue,
  speed,
  weakest,
  type Count,
  type FocusClock,
  type PracticeMetrics,
  type Settings,
  type Song,
  type State,
} from './model'
import { currentLevel, createRound, dueIds, levels, type Level, type Round } from './learning'
import { LearningStats, RoundSummary } from './components/Learning'
import { AccountButton, AccountPanel, useAccount, type Account } from './components/Account'
import { ProgressStore, applyResults } from './services/progress'
import { Keyboard } from './components/Keyboard'
import { ModuleBrowser } from './components/ModuleBrowser'
import { WeChatFooter, WeChatPanel, type WeChatCode } from './components/WeChat'
import { ttsService } from './services/tts'
import { typingSound } from './services/typing-sound'
import './style.css'

const SharePanel = lazy(async () => ({ default: (await import('./components/SharePanel')).SharePanel }))
const SongForm = lazy(() => import('./components/SongForm'))
const About = lazy(() => import('./components/About'))
const GrammarLessons = lazy(() => import('./components/GrammarLessons'))
const PhrasePractice = lazy(() => import('./components/PhrasePractice'))
type Page = 'practice' | 'phrases' | 'grammar' | 'stats' | 'about'
type Modal = 'account' | 'settings' | 'modules' | 'share' | 'song' | WeChatCode
const builtInItems = curriculum.modules.flatMap((m) => m.items)
const autoAdvanceDelayMs = 1200
const englishLetter = /^[a-z]$/i
const pad = (n: number) => String(n).padStart(2, '0')
const noPractice = emptyPracticeMetrics()
function PracticeMeasures({
  metrics,
  current = false,
}: {
  metrics: PracticeMetrics
  current?: boolean
}) {
  const percent = practiceAccuracy(metrics)
  return (
    <ul className="practice-measures">
      <li>
        {current ? '本次专注' : '专注'} <strong>{focusMinutes(metrics.focusMs)}</strong> 分钟
      </li>
      <li>完成 <strong>{metrics.chunks}</strong> 个意群</li>
      <li>准确率 <strong>{percent === null ? '—' : percent + '%'}</strong></li>
    </ul>
  )
}
const browserStorage = {
  getItem: (key: string) => localStorage.getItem(key),
  setItem: (key: string, value: string) => localStorage.setItem(key, value),
}
function Dialog({
  title,
  close,
  children,
}: {
  title: string
  close: () => void
  children: ReactNode
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const titleId = useId()
  useEffect(() => {
    dialog.current?.showModal()
  }, [])
  return (
    <dialog
      ref={dialog}
      aria-labelledby={titleId}
      onCancel={close}
      onClick={(e) => {
        if (e.target === dialog.current) close()
      }}
    >
      <div className="dialog-inner">
        <div className="section-line">
          <h2 id={titleId}>{title}</h2>
          <button aria-label="关闭" className="icon-btn" onClick={close}>
            <X size={18} />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  )
}
function App() {
  const account = useAccount()
  return <Workspace key={account.key} account={account} />
}

function Workspace({ account }: { account: Account }) {
  const [store] = useState(() => new ProgressStore(
    builtInItems, browserStorage, account.key,
    account.user && account.cloud?.progress(account.user.id),
  ))
  const s = store.current
  const modules = useMemo(() => [
    ...curriculum.modules,
    ...(s.songs ?? []).map(songModule),
  ], [s.songs])
  const items = useMemo(() => modules.flatMap((m) => m.items), [modules])
  const [grammarVisited, setGrammarVisited] = useState(false)
  const [page, setPage] = useState<Page>(() => {
    try {
      if (sessionStorage.getItem('clause-studio.phrases') === 'active') return 'phrases'
    } catch {
      // Practice also works when browser storage is unavailable.
    }
    return 'practice'
  })
  useEffect(() => {
    try {
      if (page === 'phrases') sessionStorage.setItem('clause-studio.phrases', 'active')
      else sessionStorage.removeItem('clause-studio.phrases')
    } catch {
      // The tab will open the default page after a reload.
    }
  }, [page])
  const [modal, setModal] = useState<Modal | null>(store.firstLogin && store.guest ? 'account' : null)
  const [notice, setNotice] = useState(store.notice)
  const [bad, setBad] = useState(false)
  const field = useRef<HTMLInputElement>(null)
  const upload = useRef<HTMLInputElement>(null)
  const clock = useRef<number | null>(null)
  const focusClock = useRef<FocusClock | null>(null)
  const focusTimer = useRef<number | undefined>(undefined)
  const sessionStarted = useRef(false)
  const [, refresh] = useState(0)
  const item = items.find((i) => i.id === s.draft.id)!
  const mod = modules.find((m) => m.items.some((i) => i.id === item.id))!
  const round = s.learning.round
  const level = currentLevel(s)
  const due = dueIds(s.learning.memory)
  const sequence = round?.steps.map(step => step.id) ?? (s.review.length ? s.review : mod.items.map(i => i.id))
  const idx = round?.index ?? sequence.indexOf(item.id)
  const last = idx === sequence.length - 1
  const label = round?.steps[idx].transfer ? '迁移练习'
    : round?.review ? '间隔复习' : round ? '本轮' : '练习'
  const d = s.draft,
    cfg = s.settings
  const sessionMetrics = sessionStarted.current ? s.practice.latest : null
  const total = Object.keys(s.completed).length
  const masked = blanks(item, level)
  const hidden = (pos: number) =>
    masked.some(
      (m) =>
        pos >= m.index &&
        pos < m.index + m[0].length &&
        !d.revealed.includes(m.index) &&
        pos >= d.attemptedTo,
    )
  const activeBlank = !d.done && masked.find(
    (m) =>
      m.index + m[0].length > d.typed.length && !d.revealed.includes(m.index),
  )
  const elapsed =
    d.elapsed +
    (clock.current === null
      ? 0
      : Math.max(0, Math.floor(performance.now() - clock.current)))
  useEffect(() => {
    store.notify = () => refresh(v => v + 1)
    const sync = () => void store.sync()
    const retry = () => {
      if (store.dirty || store.status === 'failed') sync()
    }
    const onVisible = () => {
      if (!document.hidden || store.dirty) sync()
    }
    if (account.user) {
      sync()
      window.addEventListener('online', sync)
      document.addEventListener('visibilitychange', onVisible)
    }
    const timer = account.user ? window.setInterval(retry, 30000) : undefined
    return () => {
      window.clearInterval(timer)
      window.removeEventListener('online', sync)
      document.removeEventListener('visibilitychange', onVisible)
      store.stop()
      ttsService.stop()
    }
  }, [store])
  useEffect(() => {
    if (account.error) setNotice(account.error)
  }, [account.error])
  function save(next: State) {
    store.save(next)
  }
  function snapshot(now = performance.now()) {
    const state = store.current
    if (clock.current === null) return state
    const elapsed =
      state.draft.elapsed + Math.max(0, Math.floor(now - clock.current))
    clock.current = now
    return { ...state, draft: { ...state.draft, elapsed } }
  }
  function pauseSentence() {
    if (clock.current === null) return
    const state = snapshot()
    clock.current = null
    save(state)
  }
  function settleFocus(state: State, now: number, stop = false) {
    const checkpoint = checkpointFocus(state, focusClock.current, now, stop)
    focusClock.current = checkpoint.clock
    if (stop) window.clearTimeout(focusTimer.current)
    return checkpoint.state
  }
  function scheduleFocusCheckpoint() {
    window.clearTimeout(focusTimer.current)
    const focus = focusClock.current
    if (focus === null) return
    const due = focusCheckpointAt(focus, store.current.practice.latest?.focusMs ?? 0)
    focusTimer.current = window.setTimeout(() => {
      const state = settleFocus(store.current, Math.floor(performance.now()))
      if (state !== store.current) save(state)
      scheduleFocusCheckpoint()
    }, Math.max(0, due - Math.floor(performance.now())))
  }
  function pause() {
    const now = performance.now()
    const state = settleFocus(snapshot(now), Math.floor(now), true)
    clock.current = null
    if (state !== store.current) save(state)
  }
  useEffect(() => {
    const timer = window.setInterval(() => {
      if (clock.current !== null) refresh((v) => v + 1)
    }, 250)
    function visibility() {
      if (document.hidden) pause()
      else refresh(v => v + 1)
    }
    window.addEventListener('pagehide', pause)
    window.addEventListener('blur', pause)
    document.addEventListener('visibilitychange', visibility)
    return () => {
      clearInterval(timer)
      window.clearTimeout(focusTimer.current)
      window.removeEventListener('pagehide', pause)
      window.removeEventListener('blur', pause)
      document.removeEventListener('visibilitychange', visibility)
    }
  }, [])
  useEffect(() => {
    if (page === 'practice' && !modal)
      field.current?.focus({ preventScroll: true })
  }, [page, modal, item.id, idx, round?.finished])
  useEffect(() => {
    if (notice) {
      const t = setTimeout(() => setNotice(''), 5500)
      return () => clearTimeout(t)
    }
  }, [notice])
  const focus = () => field.current?.focus({ preventScroll: true })
  useEffect(() => {
    if (page !== 'practice' || modal) return
    function focusPractice(e: MouseEvent) {
      const target = e.target
      if (!(target instanceof Element) || e.defaultPrevented) return
      if (target !== field.current && target.closest(
        'button, a, input, select, textarea, label, summary, dialog, [contenteditable]'
      )) return
      if (window.getSelection()?.isCollapsed === false) return
      if (cfg.typingSound && !d.done) typingSound.prepare()
      focus()
    }
    document.addEventListener('click', focusPractice)
    return () => document.removeEventListener('click', focusPractice)
  }, [page, modal, cfg.typingSound, d.done])
  function setting<K extends keyof Settings>(key: K, value: Settings[K]) {
    const state = snapshot()
    const settings = { ...state.settings, [key]: value }
    if (key === 'mode' || key === 'roundSize') {
      if (settings.mode === 'smart') {
        beginRound(item.id, undefined, settings)
      } else {
        start(item.id, state.review, { ...state, settings })
      }
      return
    }
    save({ ...state, settings })
  }
  function start(id: string, review: string[] = [], current = store.current, active?: Round) {
    const state = settleFocus(current, Math.floor(performance.now()), true)
    clock.current = null
    setBad(false)
    ttsService.stop()
    const learning = { ...state.learning, round: active }
    const mode = active ? 'smart' : state.settings.mode === 'smart' ? 'guided' : state.settings.mode
    save({ ...state, draft: freshDraft(id), review, learning, settings: { ...state.settings, mode } })
    setPage('practice')
    setModal(null)
    focus()
  }
  function beginRound(first: string, review?: string[], settings = cfg, transfer = false) {
    pause()
    const state = { ...store.current, settings }
    const ids = modules.find(m => m.items.some(i => i.id === first))!.items.map(i => i.id)
    const nextRound = createRound(state, ids, first, review)
    if (transfer) nextRound.steps[0] = { id: first, level: 3, transfer: true }
    if (round?.finished && round.completed === round.steps.length) {
      state.learning = { ...state.learning, continued: state.learning.continued + 1 }
    }
    if (round?.finished && settings.breakMinutes &&
      state.practice.totals.focusMs - state.learning.breakMs >= settings.breakMinutes * 60000) {
      state.learning = { ...state.learning, breakMs: state.practice.totals.focusMs }
    }
    start(nextRound.steps[0].id, [], state, nextRound)
  }
  function reportAttention(attention: boolean) {
    if (!round?.finished || round.attention !== undefined) return
    const learning = s.learning
    save({ ...s, learning: {
      ...learning, round: { ...round, attention },
      reports: learning.reports + 1,
      focused: learning.focused + Number(attention),
    } })
  }
  function resume() {
    if (round?.review && due.length) beginRound(due[0], due)
    else beginRound(round?.nextId ?? item.id)
  }
  function transfer(id: string) {
    beginRound(id, [id], cfg, true)
  }
  function reset() {
    if (!round || !d.done) start(item.id, s.review, store.current, round)
  }
  function changeLevel(value: Level) {
    if (value === level) return
    if (!round) {
      if (value === 1) setting('mode', 'guided')
      else start(item.id, s.review, { ...store.current, settings: { ...cfg, recallLevel: value } })
    } else if (!d.done) {
      const steps = round.steps.map((step, i) => i === idx ? { ...step, level: value } : step)
      start(item.id, [], store.current, { ...round, steps })
    }
  }
  function next() {
    if (round) {
      if (round.finished) return resume()
      if (!last) {
        start(sequence[idx + 1], [], store.current, { ...round, index: idx + 1 })
      } else if (!cfg.roundSize && !round.review) {
        resume()
      } else {
        pause()
        const state = store.current
        save({ ...state, learning: { ...state.learning, round: { ...round, finished: true } } })
      }
      return
    }
    if (s.review.length && idx === sequence.length - 1) {
      start(item.id)
      setPage('stats')
      setNotice('本次复习已结束。')
      return
    }
    start(sequence[(idx + 1) % sequence.length], s.review)
  }
  useEffect(() => {
    if (round?.finished || !d.done || !cfg.autoAdvance || page !== 'practice' || modal) return
    let timer: number
    function advanceWhenReady() {
      if (store.current.draft !== d || document.hidden || !document.hasFocus()) return
      if (ttsService.isSpeaking()) {
        timer = window.setTimeout(advanceWhenReady, 150)
        return
      }
      next()
    }
    function schedule() {
      window.clearTimeout(timer)
      if (!document.hidden && document.hasFocus())
        timer = window.setTimeout(advanceWhenReady, autoAdvanceDelayMs)
    }
    schedule()
    window.addEventListener('focus', schedule)
    window.addEventListener('blur', schedule)
    document.addEventListener('visibilitychange', schedule)
    return () => {
      window.clearTimeout(timer)
      window.removeEventListener('focus', schedule)
      window.removeEventListener('blur', schedule)
      document.removeEventListener('visibilitychange', schedule)
    }
  }, [d, cfg.autoAdvance, page, modal, s.review, round?.finished])
  const speak = () => {
    if (!ttsService.available()) {
      setNotice('当前浏览器无法朗读。')
      return
    }
    if (level > 1 && !d.done) {
      const state = store.current
      save({ ...state, draft: { ...state.draft, audio: true } })
    }
    ttsService.speak(item.text, cfg.accent, cfg.rate)
  }
  function type(char: string) {
    if (store.current.draft.done || !/^[ -~]$/.test(char)) return
    const now = performance.now()
    if (store.current.settings.typingSound && englishLetter.test(char))
      typingSound.play(() => store.current.settings.typingSound)
    const timestamp = Math.floor(now)
    if (clock.current === null) clock.current = now
    const state = settleFocus(snapshot(now), timestamp)
    const pos = state.draft.typed.length
    const result = input(state, item, char, !sessionStarted.current)
    sessionStarted.current = true
    focusClock.current = result.draft.done
      ? null
      : { savedThrough: timestamp, lastInput: timestamp }
    setBad(cfg.strict && char !== item.text[pos])
    if (result.draft.done) {
      clock.current = null
      if (cfg.sentenceAudio) speak()
      else ttsService.stop()
    } else if (result.draft.typed.length > pos && char === item.text[pos]) {
      const prefix = item.text.slice(0, pos + 1)
      const word =
        cfg.cue === 'word' && char === ' '
          ? prefix.trimEnd().split(' ').at(-1)
          : undefined
      let end = -1
      const chunk =
        cfg.cue === 'chunk'
          ? item.chunks.find((c) => {
              end += c.phrase.length + 1
              return pos === end - 1
            })
          : undefined
      if (word || chunk)
        ttsService.speak(word || chunk!.phrase, cfg.accent, cfg.rate, true)
    }
    save(result)
    scheduleFocusCheckpoint()
  }
  function backspace() {
    const { draft } = store.current
    if (draft.done || (!bad && !draft.typed)) return
    const now = performance.now()
    const timestamp = Math.floor(now)
    let state = bad ? store.current : snapshot(now)
    if (sessionStarted.current) {
      state = settleFocus(state, timestamp)
      focusClock.current = { savedThrough: timestamp, lastInput: timestamp }
    }
    if (!bad) {
      state = {
        ...state,
        draft: { ...state.draft, typed: state.draft.typed.slice(0, -1) },
      }
    }
    if (state !== store.current) save(state)
    scheduleFocusCheckpoint()
    setBad(false)
  }
  useEffect(() => {
    function shortcuts(e: KeyboardEvent) {
      if (page !== 'practice' || modal || e.isComposing) return
      const modKey = e.metaKey || e.ctrlKey
      if (e.altKey && e.code === 'KeyF') {
        e.preventDefault()
        setting('focusView', !cfg.focusView)
        return
      }
      if (round?.finished) {
        if (modKey && e.key === 'Enter') {
          e.preventDefault()
          resume()
        }
        return
      }
      if (
        (modKey && e.key === ';') ||
        (e.target === field.current && e.key === 'Tab' && !e.shiftKey)
      ) {
        e.preventDefault()
        speak()
      } else if (modKey && e.key === 'Enter') {
        e.preventDefault()
        next()
      } else if (e.key === 'Escape') {
        e.preventDefault()
        reset()
      }
    }
    window.addEventListener('keydown', shortcuts)
    return () => window.removeEventListener('keydown', shortcuts)
  })
  function openModal(m: Modal) {
    pause()
    setModal(m)
  }
  function exportBackup(cloud = false) {
    pause()
    const data = cloud && store.conflict
      ? applyResults(initial(builtInItems[0].id), store.conflict.data, store.ids)
      : store.current
    const url = URL.createObjectURL(
      new Blob([JSON.stringify(data, null, 2)], {
        type: 'application/json',
      }),
    )
    const a = document.createElement('a')
    a.href = url
    a.download = cloud ? 'clause-studio-cloud.json' : 'clause-studio-backup.json'
    a.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }
  async function importBackup(file?: File) {
    if (!file) return
    try {
      const restored = parseBackup(await file.text(), builtInItems)
      if (!window.confirm(account.user
        ? '用备份替换本机账号数据？内置练习记录也会同步到云端。'
        : '使用备份替换当前设备的学习进度、设置和自己添加的歌曲？')) return
      clock.current = null
      window.clearTimeout(focusTimer.current)
      focusClock.current = null
      sessionStarted.current = false
      ttsService.stop()
      setBad(false)
      save(restored)
      setNotice('已恢复备份。')
      setModal(null)
      setPage('practice')
    } catch {
      setNotice('备份无效，当前进度已保留。')
    } finally {
      if (upload.current) upload.current.value = ''
    }
  }
  const queue = page === 'stats' ? reviewQueue(s, items) : []
  function beginReview() {
    if (queue.length) start(queue[0], queue)
  }
  function selectModule(module: (typeof modules)[number]) {
    if (module === mod && !s.review.length) {
      setModal(null)
      setPage('practice')
      focus()
      return
    }
    const id = (module.items.find(i => !s.completed[i.id]) ?? module.items[0]).id
    if (round) beginRound(id)
    else start(id)
  }
  function addSong(song: Song) {
    const songs = store.current.songs ?? []
    if (songs.some((existing) => existing.title === song.title))
      throw Error('已添加过这首歌。请用不同的歌名区分版本。')
    const module = songModule(song)
    start(module.items[0].id, [], { ...store.current, songs: [...songs, song] })
  }
  const moduleBrowser = (
    <ModuleBrowser
      modules={modules}
      onAddSong={() => openModal('song')}
      currentCategoryId={mod.categoryId}
      selectedModuleId={s.review.length ? undefined : mod.id}
      completed={s.completed}
      onSelect={selectModule}
    />
  )
  let offset = 0
  const pageLabels = {
    practice: 'PRACTICE WORKSPACE',
    phrases: 'PHRASAL VERBS & CHUNKS',
    stats: 'LEARNING PROGRESS',
    about: 'ABOUT CLAUSE STUDIO',
  }
  const pageTitles = {
    practice: '语块练习台',
    phrases: '常用短语练习',
    grammar: '语法概念',
    stats: '学习统计',
    about: '关于句练',
  }
  return (
    <>
      <header>
        <div className="header-inner">
          <a
            className="brand"
            href="#"
            onClick={(e) => {
              e.preventDefault()
              setPage('practice')
              focus()
            }}
          >
            <span className="brand-mark">
              <AudioLines size={25} strokeWidth={2.5} />
            </span>
            句练<span className="brand-en">Clause Studio</span>
          </a>
          <nav>
            <button
              className={page === 'practice' ? 'active' : ''}
              aria-current={page === 'practice' ? 'page' : undefined}
              onClick={() => {
                setPage('practice')
                focus()
              }}
            >
              <Keys />
              练习台
            </button>
            <button
              className={page === 'phrases' ? 'active' : ''}
              aria-current={page === 'phrases' ? 'page' : undefined}
              onClick={() => {
                pause()
                ttsService.stop()
                setPage('phrases')
                if (page === 'phrases') focus()
              }}
            >
              <MessagesSquare />
              常用短语
            </button>
            <button
              className={page === 'grammar' ? 'active' : ''}
              aria-current={page === 'grammar' ? 'page' : undefined}
              onClick={() => {
                pause()
                ttsService.stop()
                setGrammarVisited(true)
                setPage('grammar')
              }}
            >
              <BookOpen />
              语法概念
            </button>
            <button
              className={page === 'stats' ? 'active' : ''}
              aria-current={page === 'stats' ? 'page' : undefined}
              onClick={() => {
                pause()
                setPage('stats')
              }}
            >
              <ChartNoAxesColumnIncreasing />
              学习统计
            </button>
            <button
              className={page === 'about' ? 'active' : ''}
              aria-current={page === 'about' ? 'page' : undefined}
              onClick={() => {
                pause()
                ttsService.stop()
                setPage('about')
              }}
            >
              <Info />
              关于句练
            </button>
          </nav>
          <div className="header-actions">
            <button aria-haspopup="dialog" onClick={() => openModal('share')}>
              <Share2 size={16} aria-hidden="true" />
              分享
            </button>
            <button onClick={() => openModal('settings')}>
              <Settings2 size={16} />
              设置
            </button>
            <a
              className="github-link"
              href="https://github.com/xilu0/english-clause-typing-trainer"
              target="_blank"
              rel="noopener noreferrer"
              aria-label="GitHub 项目（在新标签页打开）"
            >
              <Github size={16} aria-hidden="true" />
              <span>GitHub</span>
            </a>
          </div>
        </div>
      </header>
      <main className={page === 'practice' && cfg.focusView ? 'focused' : ''}>
        <div className={'page-title' + (page === 'practice' ? ' practice-title' : '')}>
          <div>
            {page !== 'grammar' && (
              <div className="eyebrow">
                <i />
                {pageLabels[page]}
              </div>
            )}
            <h1>{pageTitles[page]}</h1>
          </div>
          <AccountButton account={account} store={store} open={() => openModal('account')} />
          {page === 'practice' && (
            <div className="practice-summary">
              <PracticeMeasures metrics={sessionMetrics ?? noPractice} current />
            </div>
          )}
        </div>
        {page === 'practice' ? (
          <div className="workspace">
            <aside>
              <div className="section-line side-heading">
                <h2>
                  <BookOpen size={18} />
                  学习模块
                </h2>
                <small>{pad(modules.length)}</small>
              </div>
              {moduleBrowser}
              {due.length > 0 && <button className="review-link" onClick={() => beginRound(due[0], due)}>
                <Clock3 size={16} /> 待复习 {due.length} 句 <ChevronRight size={15} />
              </button>}
              <div className="overall">
                <div className="section-line">
                  <h3>总体进度</h3>
                  <span>{Math.round((total / items.length) * 100)}%</span>
                </div>
                <div className="bar">
                  <i style={{ width: (total / items.length) * 100 + '%' }} />
                </div>
                <small>
                  已完成 {total} / {items.length} 句
                </small>
              </div>
              <button
                className="review-link"
                onClick={() => {
                  pause()
                  setPage('stats')
                }}
              >
                <RotateCcw size={16} />
                易错专项复习{account.user && '（本机）'}
                <ChevronRight size={15} />
              </button>
            </aside>
            <div className="main-column">
              <button
                className="mobile-mod"
                onClick={() => openModal('modules')}
              >
                <PanelLeft size={16} /> {mod.title} · 切换模块
              </button>
              {round?.finished ? (
                <RoundSummary state={s} resume={resume} transfer={transfer} report={reportAttention}
                  retry={() => beginRound(item.id, [...new Set(round.retry)])}
                  finish={() => {
                    start(round.nextId)
                    setPage('stats')
                  }} />
              ) : <>
              <section className="panel arena">
                <div className="arena-top">
                  <span className="lesson-name">
                    <i />
                    {s.review.length ? '专项复习' : mod.title}
                  </span>
                  <div className="mode-tools">
                    <button className="text-btn focus-toggle" aria-pressed={cfg.focusView}
                      title="切换专注模式 (Alt + F)"
                      onClick={() => {
                        setting('focusView', !cfg.focusView)
                        focus()
                      }}>
                      <Focus size={16} />{cfg.focusView ? '退出专注' : '专注'}
                    </button>
                    <div className="segmented">
                      {(['guided', 'recall', 'smart'] as const).map((mode, k) => (
                        <button
                          key={mode}
                          aria-pressed={cfg.mode === mode}
                          className={cfg.mode === mode ? 'on' : ''}
                          onClick={() => {
                            if (cfg.mode !== mode) setting('mode', mode)
                            focus()
                          }}
                        >
                          {k === 2 ? <Sparkles size={14} /> : k === 1 ? <Eye size={14} /> : <Keys size={14} />}{' '}
                          {['跟打', '回忆', '智能练习'][k]}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
                {round && <div className="bar round-progress">
                  <i style={{ width: (idx + Number(d.done)) / sequence.length * 100 + '%' }} />
                </div>}
                <div className="exercise">
                  <div className="exercise-meta">
                    <span className="counter">
                      {label} {pad(idx + 1)} <em>/ {pad(sequence.length)}</em>
                    </span>
                    <span className="scene">
                      {mod.categoryId === 'music' ? <Music2 size={12} /> : <Monitor size={12} />}
                      {item.contextTag}
                    </span>
                    {round && !round.review && <select aria-label="每轮题数（更改后重新开始）"
                      title="更改后重新开始本轮" value={cfg.roundSize}
                      onChange={e => {
                        setting('roundSize', Number(e.target.value) as Settings['roundSize'])
                        focus()
                      }}>
                      <option value={5}>快速 · 5 句</option>
                      <option value={10}>标准 · 10 句</option>
                      <option value={20}>深度 · 20 句</option>
                      <option value={0}>自由练习</option>
                    </select>}
                    {(round || level > 1) && <select aria-label="本句难度" value={level}
                      disabled={!!round && d.done}
                      onChange={e => {
                        changeLevel(Number(e.target.value) as Level)
                        focus()
                      }}>
                      {levels.map((name, i) => <option key={name} value={i + 1}>L{i + 1} {name}</option>)}
                    </select>}
                  </div>
                  {level === 4 && <p className="reference-tip">按参考句核对，其他译法也可能正确。</p>}
                  <h2 className="meaning">{item.meaning}</h2>
                  <div className={'typing ' + (d.done ? 'done' : '')}>
                    <input
                      ref={field}
                      aria-label="输入完整英文句子"
                      aria-describedby="practice-target"
                      className="type-field"
                      autoCapitalize="off"
                      autoCorrect="off"
                      autoComplete="off"
                      spellCheck={false}
                      value=""
                      onBlur={pauseSentence}
                      onPaste={(e) => e.preventDefault()}
                      onKeyDown={(e) => {
                        if (e.key === 'Backspace') {
                          e.preventDefault()
                          backspace()
                        } else if (
                          cfg.typingSound &&
                          !d.done &&
                          !e.nativeEvent.isComposing &&
                          !e.ctrlKey &&
                          !e.metaKey &&
                          !e.altKey &&
                          englishLetter.test(e.key)
                        ) {
                          typingSound.prepare()
                        }
                      }}
                      onChange={(e) => {
                        if (e.target.value.length === 1) type(e.target.value)
                      }}
                    />
                    <div className="target" id="practice-target">
                      {item.chunks.map((c, k) => {
                        const begin = offset
                        offset += c.phrase.length + 1
                        return (
                          <span key={k}>
                            <span
                              className={cfg.chunks ? 'chunk c' + (k % 3) : ''}
                            >
                              {[...c.phrase].map((ch, j) =>
                                letter(ch, begin + j),
                              )}
                            </span>
                            {k < item.chunks.length - 1 &&
                              letter(' ', offset - 1)}
                          </span>
                        )
                      })}
                    </div>
                  </div>
                  <div className="exercise-tools">
                    <button
                      onClick={() => {
                        speak()
                        focus()
                      }}
                    >
                      <Volume2 size={16} />
                      重读 <kbd>Tab</kbd>
                    </button>
                    <button
                      aria-pressed={cfg.chunks}
                      onClick={() => {
                        setting('chunks', !cfg.chunks)
                        focus()
                      }}
                    >
                      <SlidersHorizontal size={14} />
                      语块{' '}
                      <span className={'switch ' + (cfg.chunks ? 'yes' : '')} />
                    </button>
                    {level > 1 && (
                      <button
                        disabled={!activeBlank}
                        onClick={() => {
                          if (activeBlank)
                            save({
                              ...store.current,
                              draft: {
                                ...store.current.draft,
                                revealed: [...d.revealed, activeBlank.index],
                              },
                            })
                          focus()
                        }}
                      >
                        <Eye size={15} />
                        提示
                      </button>
                    )}
                  </div>
                  {cfg.chunks && (level === 1 || d.done) && (
                    <p className="note">
                      {item.chunks
                        .map((c) => c.note)
                        .filter(Boolean)
                        .join(' ')}
                    </p>
                  )}
                </div>
                <div className="arena-bottom">
                  <span>
                    {d.done ? (
                      <>
                        <CircleCheck size={16} />
                        {level > 1 ? (d.revealed.length || d.audio || d.wrongRecall
                          ? '已完成 · 明天再练' : '独立回忆成功') :
                          cfg.autoAdvance ? '已完成 · 即将自动继续' : '本句已完成'}
                      </>
                    ) : (
                      <>
                        <span className="live-dot" />
                        {d.attempts ? '正在练习' : '等待输入'}
                      </>
                    )}
                  </span>
                  <div>
                    <button
                      className="reset"
                      title="重置当前句 (Esc)"
                      disabled={!!round && d.done}
                      onClick={reset}
                    >
                      <RotateCcw size={15} />
                      重置
                    </button>
                    <button className="primary" onClick={next}>
                      {round && last && (cfg.roundSize || round.review) ? '本轮小结' : s.review.length && last
                        ? '结束复习'
                        : '下一句'}
                      <ChevronRight size={16} />
                    </button>
                  </div>
                </div>
              </section>
              {mod.speakingCues && !s.review.length && !round && (
                <details className="panel speaking-practice" key={mod.id}>
                  <summary>口语练习 · 从一句到三分钟</summary>
                  <p>{mod.description}</p>
                  <p>
                    先看提示连说一段，再连说全文。卡住时回练那一句，然后从段首重说。
                    最后一轮把提示也盖住，试着完整介绍自己。
                  </p>
                  <ol>
                    {mod.speakingCues.map((cue) => (
                      <li key={cue}>{cue}</li>
                    ))}
                  </ol>
                  <details>
                    <summary>查看英文全文</summary>
                    <p lang="en">{mod.items.map(({ text }) => text).join(' ')}</p>
                  </details>
                </details>
              )}
              <div className="metrics">
                {[
                  [
                    Gauge,
                    '打字速度',
                    speed({ ...d, elapsed }, item.text),
                    'WPM',
                  ],
                  [Crosshair, '准确率', accuracy(d), '%'],
                  [
                    Clock3,
                    '本轮用时',
                    d.done
                      ? pad(focusMinutes(elapsed)) + ':' + pad(Math.floor(elapsed / 1000) % 60)
                      : '—',
                    '',
                  ],
                ].map(([Icon, label, val, unit], k) => {
                  const I = Icon as typeof Gauge
                  return (
                    <div className="metric" key={k}>
                      <div className={'metric-icon m' + k}>
                        <I size={19} />
                      </div>
                      <div>
                        <small>{String(label)}</small>
                        <strong>
                          {String(val)} <em>{String(unit)}</em>
                        </strong>
                      </div>
                    </div>
                  )
                })}
              </div>
              <Keyboard
                target={
                  d.done || hidden(d.typed.length)
                    ? undefined
                    : item.text[d.typed.length]
                }
                open={cfg.keyboard}
                toggle={() => {
                  setting('keyboard', !cfg.keyboard)
                  focus()
                }}
              />
              <div className="shortcuts">
                <Command size={13} />
                <span>
                  <kbd>Tab</kbd> 重读
                </span>
                <span>
                  <kbd>Esc</kbd> 重置
                </span>
                <span>
                  <kbd>Ctrl / ⌘ + Enter</kbd> 下一句
                </span>
              </div>
              </>}
            </div>
          </div>
        ) : page === 'phrases' ? (
          <Suspense fallback={<p role="status">正在加载常用短语…</p>}>
            <PhrasePractice field={field} storageKey={account.key + ':phrases'} settings={cfg}
              paused={!!modal} toggleKeyboard={() => setting('keyboard', !cfg.keyboard)} />
          </Suspense>
        ) : page === 'stats' ? (
          <section className="stats-grid">
            <div className="panel stats practice-stats">
              <section>
                <h2>{sessionMetrics || !s.practice.latest ? '本次练习' : '最近一次练习'}</h2>
                <PracticeMeasures metrics={s.practice.latest ?? noPractice} />
              </section>
              <section>
                <h2>累计练习{account.user && '（本机）'}</h2>
                <PracticeMeasures metrics={s.practice.totals} />
              </section>
            </div>
            <LearningStats signedIn={!!account.user} state={s} due={due} review={() => beginRound(due[0], due)} transfer={transfer} />
            <div className="panel stats">
              <h2>
                <BookOpen size={19} /> 模块掌握度
              </h2>
              {modules.map((m) => {
                const scores = m.items
                  .map((i) => s.completed[i.id])
                  .filter(Boolean)
                const sum = scores.reduce(
                  (a, b) => ({
                    attempts: a.attempts + b.attempts,
                    errors: a.errors + b.errors,
                  }),
                  { attempts: 0, errors: 0 },
                )
                return (
                  <div className="stat-row" key={m.id}>
                    <strong>{m.title}</strong>
                    <p>
                      已完成 {scores.length} / {m.items.length} 句 · 平均准确率{' '}
                      {sum.attempts ? accuracy(sum) + '%' : '—'}
                    </p>
                    <div className="bar">
                      <i
                        style={{
                          width: (scores.length / m.items.length) * 100 + '%',
                        }}
                      />
                    </div>
                  </div>
                )
              })}
            </div>
            <div className="panel stats">
              <h2>
                <ListFilter size={19} /> 易错专项复习{account.user && '（本机）'}
              </h2>
              {(['words', 'keys'] as const).map((k, i) => (
                <div className="stat-row" key={k}>
                  <h3>{i ? '易错按键' : '易错单词'}</h3>
                  {weakest(s[k]).length ? (
                    weakest(s[k])
                      .slice(0, 5)
                      .map(([w, c]: [string, Count]) => (
                        <p className="weak" key={w}>
                          <b>{w === ' ' ? 'Space' : w}</b> {100 - accuracy(c)}%
                          · {c.errors} / {c.attempts} 次
                        </p>
                      ))
                  ) : (
                    <p>还没有错误记录</p>
                  )}
                </div>
              ))}
              <button
                className="primary"
                disabled={!queue.length}
                onClick={beginReview}
              >
                <RotateCcw size={15} />
                开始复习（{queue.length} 句）
              </button>
            </div>
          </section>
        ) : null}
        {page === 'about' && (
          <Suspense fallback={<p role="status">正在加载关于句练…</p>}>
            <About
              onPractice={() => {
                setPage('practice')
                window.scrollTo(0, 0)
              }}
            />
          </Suspense>
        )}
        {grammarVisited && (
          <Suspense fallback={<p role="status">正在加载语法概念…</p>}>
            <GrammarLessons
              active={page === 'grammar'}
              onPractice={id => selectModule(modules.find(module => module.id === id)!)}
            />
          </Suspense>
        )}
        {!(page === 'practice' && cfg.focusView) && (
          <WeChatFooter expanded={page === 'about'} onOpen={openModal} />
        )}
      </main>
      {modal && typeof modal === 'object' && (
        <Dialog title={modal.label} close={() => setModal(null)}>
          <WeChatPanel code={modal} />
        </Dialog>
      )}
      {modal === 'account' && (
        <Dialog title="账号与同步" close={() => setModal(null)}>
          <AccountPanel account={account} store={store} backup={exportBackup} />
        </Dialog>
      )}
      {modal === 'share' && (
        <Dialog title="分享句练" close={() => setModal(null)}>
          <Suspense fallback={<p role="status">正在加载分享面板…</p>}>
            <SharePanel />
          </Suspense>
        </Dialog>
      )}
      {modal === 'modules' && (
        <Dialog title="学习模块" close={() => setModal(null)}>
          {moduleBrowser}
        </Dialog>
      )}
      {modal === 'song' && (
        <Dialog title="添加歌曲" close={() => setModal(null)}>
          <Suspense fallback={<p role="status">正在加载…</p>}>
            <SongForm onAdd={addSong} />
          </Suspense>
        </Dialog>
      )}
      {modal === 'settings' && (
        <Dialog title="练习设置" close={() => setModal(null)}>
          <h3 className="group-label">
            <Keys size={15} />
            输入
          </h3>
          <label>
            智能练习轮末休息提醒
            <select value={cfg.breakMinutes} onChange={e => setting('breakMinutes', Number(e.target.value) as Settings['breakMinutes'])}>
              <option value={0}>关闭</option>
              {[10, 20, 30].map(n => <option key={n} value={n}>{n} 分钟</option>)}
            </select>
          </label>
          <label>
            错误处理
            <select
              value={cfg.strict ? 'strict' : 'flow'}
              onChange={(e) => setting('strict', e.target.value === 'strict')}
            >
              <option value="flow">标红并继续</option>
              <option value="strict">修正后继续</option>
            </select>
          </label>
          <label>
            自动下一句（停留 1.2 秒）
            <input
              type="checkbox"
              checked={cfg.autoAdvance}
              onChange={(e) => setting('autoAdvance', e.target.checked)}
            />
          </label>
          <label>
            打字音效
            <input
              type="checkbox"
              checked={cfg.typingSound}
              onChange={(e) => setting('typingSound', e.target.checked)}
            />
          </label>
          <h3 className="group-label">
            <Headphones size={15} />
            发音
          </h3>
          {!ttsService.available() && <p>当前浏览器无法朗读。</p>}
          <label>
            英语口音
            <select
              value={cfg.accent}
              onChange={(e) =>
                setting('accent', e.target.value as Settings['accent'])
              }
            >
              <option value="en-US">美式英语</option>
              <option value="en-GB">英式英语</option>
            </select>
          </label>
          <label>
            语速
            <select
              value={cfg.rate}
              onChange={(e) => setting('rate', Number(e.target.value))}
            >
              {[0.85, 1, 1.15].map((n) => (
                <option key={n} value={n}>
                  {n.toFixed(n === 1 ? 1 : 2)}×
                </option>
              ))}
            </select>
          </label>
          <label>
            输入时朗读
            <select
              value={cfg.cue}
              onChange={(e) =>
                setting('cue', e.target.value as Settings['cue'])
              }
            >
              <option value="off">关闭</option>
              <option value="word">单词末尾</option>
              <option value="chunk">语块末尾</option>
            </select>
          </label>
          <label>
            完成后朗读整句
            <input
              type="checkbox"
              checked={cfg.sentenceAudio}
              onChange={(e) => setting('sentenceAudio', e.target.checked)}
            />
          </label>
          <h3 className="group-label">
            <Layers3 size={15} />
            本地备份
          </h3>
          <div className="backup">
            <button onClick={() => exportBackup()}>
              <Download size={15} />
              导出 JSON
            </button>
            <button onClick={() => upload.current?.click()}>
              <Upload size={15} />
              导入 JSON
            </button>
          </div>
          <input
            hidden
            ref={upload}
            type="file"
            accept=".json,application/json"
            onChange={(e) => void importBackup(e.target.files?.[0])}
          />
          {notice && <p role="status">{notice}</p>}
        </Dialog>
      )}
      {notice && !modal && (
        <div className="toast" role="status">
          <Check size={15} />
          {notice}
        </div>
      )}
    </>
  )
  function letter(ch: string, pos: number) {
    const cls =
      pos < d.typed.length
        ? d.typed[pos] === ch
          ? 'correct'
          : 'wrong'
        : pos === d.typed.length
          ? 'cursor' + (bad ? ' wrong' : '')
          : ''
    return (
      <span key={pos} className={cls}>
        {hidden(pos) ? '_' : ch}
      </span>
    )
  }
}
createRoot(document.getElementById('root')!).render(<App />)
