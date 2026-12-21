import { useState } from 'react'
import { ArrowRight, BookOpen, Brain, ChevronDown, ExternalLink, Eye, Layers3 } from 'lucide-react'

const studies = [
  {
    icon: Brain,
    topic: 'MAC 无聊模型',
    title: '练习太简单或太难，为什么都可能无聊？',
    finding: 'MAC 模型关注两件事。第一，任务难度和你此刻能投入的注意力是否匹配？太轻松或太吃力，都可能让人分心。第二，练习对你有意义吗？即使难度合适，内容和自己的目标无关也可能让人厌倦。',
    tip: '挑一句明天就用得上的英语。写不出整句时先跟打，觉得太容易时再切到「回忆」。',
    excerpt: 'boredom results from two types of attentional deficits, understimulation and overstimulation',
    source: 'Westgate & Wilson · 2018',
    url: 'https://pubmed.ncbi.nlm.nih.gov/29963873/',
  },
  {
    icon: Eye,
    topic: '熟练打字者的视觉反馈',
    title: '为什么每敲一个字母就有回应？',
    finding: '研究者让熟练打字者在两种条件下输入单词。和看不到输入结果时相比，屏幕显示输入结果时，参与者能更准确地判断自己有没有打错。实验考察的是发现输入错误的能力。',
    tip: '默认的「标红并继续」让你自己决定何时停下。偶尔按错键没关系，红色只表示输入与例句不同。',
    excerpt: 'explicit error monitoring was more accurate when response echoes were present than when they were absent',
    source: 'Snyder, Logan & Yamaguchi · 2015',
    url: 'https://pubmed.ncbi.nlm.nih.gov/25142895/',
  },
  {
    icon: Layers3,
    topic: '固定表达与语块',
    title: '为什么把几个词放在一起读？',
    finding: '在两项语法判断实验中，英语母语者和英语学习者遇到惯用的词组时，都比遇到对照词组反应更快、出错更少。句练还会按句意划分语块，其中有些是可以灵活替换的从句。',
    tip: '读到 when you arrive 时，先把它理解为「你到的时候」。再把 arrive 换成 finish，就能说「你做完的时候」。',
    excerpt: 'both native and nonnative speakers responded to the formulaic sequences significantly faster and with fewer errors',
    source: 'Jiang & Nekrasova · 2007',
    url: 'https://eric.ed.gov/?id=EJ774869',
  },
  {
    icon: BookOpen,
    topic: '提取练习',
    title: '已经跟打过了，为什么还要回忆？',
    finding: '读完文章后，一组学生尝试凭记忆写出内容，另一组反复阅读。五分钟后测试，反复阅读的学生记得更多。两天或一周后再测，主动回忆的学生表现更好。',
    tip: '切到「回忆」，试着想起被藏住的词。卡住时可以点「提示」。隔天再试一次，看看这次能否自己想起来。',
    excerpt: 'on the delayed tests, prior testing produced substantially greater retention than studying',
    source: 'Roediger & Karpicke · 2006',
    url: 'https://pubmed.ncbi.nlm.nih.gov/16507066/',
  },
]

function Example() {
  const [step, setStep] = useState(0)
  const [revealed, setRevealed] = useState(false)

  return (
    <section className="about-example" aria-label="练习示例">
      <div className="segmented" role="group" aria-label="切换示例">
        {['读语块', '看反馈', '试回忆'].map((label, index) => (
          <button
            key={label}
            className={step === index ? 'on' : ''}
            aria-pressed={step === index}
            onClick={() => {
              setStep(index)
              setRevealed(false)
            }}
          >
            {label}
          </button>
        ))}
      </div>
      <div aria-live="polite">
        <p>到了给我打电话。</p>
        <p className="about-sentence" lang="en">
          <span className={'chunk' + (step === 1 ? ' correct' : '')}>Call me</span>{' '}
          <span className="chunk c1">
            {step === 1 ? (
              <><span className="correct">wh</span><span className="wrong">e</span><span className="cursor">n</span></>
            ) : step === 2 && !revealed ? '____' : 'when'} you arrive.
          </span>
        </p>
        {step === 0 && <p>前半句说要做什么，后半句说什么时候做。英语把「到了」放在后面，用 when 引出时间状语从句。</p>}
        {step === 1 && <p>假如把 when 的第三个字母打成了 a，例句里的 e 就会标红。你可以接着打 n，也可以退格修正。</p>}
        {step === 2 && <p>{revealed ? 'when 表示「当……的时候」。试着把整句说出来。' : '想一想，哪个词能把「打电话」和「到达的时间」连起来？'}</p>}
      </div>
      {step === 2 && (
        <button className="about-reveal" onClick={() => setRevealed(!revealed)}>
          {revealed ? '再想一次' : '查看答案'}
        </button>
      )}
    </section>
  )
}

export default function About({ onPractice }: { onPractice: () => void }) {
  return (
    <article className="about">
      <div className="panel about-intro">
        <div>
          <h2>在句子里练语块，<br /><span>每一键都有回应。</span></h2>
          <p>看得懂一句英语，自己写却卡在第一个词？句练把句子分成有意义的几块，让你先跟着例句敲一遍，再试着自己想起关键词。</p>
          <p>想起 when 这个词，敲下四个字母，就能看到四次反馈。手指顺着拼写往下走，眼睛还在看这句话。遇到陌生的语块，随时可以慢下来想想它的意思。</p>
        </div>
        <Example />
      </div>

      <h2>练习背后的研究</h2>
      <p>下面四项研究启发了句练的设计。它们各自研究了不同的学习或输入任务，没有直接测试句练的效果。</p>
      <div className="about-studies">
        {studies.map(({ icon: Icon, topic, title, finding, tip, excerpt, source, url }) => (
          <section key={topic} className="panel about-study">
            <div className="about-topic"><Icon size={17} aria-hidden="true" />{topic}</div>
            <h3>{title}</h3>
            <p>{finding}</p>
            <p className="about-tip"><strong>练习建议</strong>{tip}</p>
            <details>
              <summary>英文摘要节选与来源 <ChevronDown size={16} aria-hidden="true" /></summary>
              <blockquote lang="en">“{excerpt}”</blockquote>
              <a href={url} target="_blank" rel="noopener noreferrer">
                {source} <ExternalLink size={14} aria-hidden="true" />
              </a>
            </details>
          </section>
        ))}
      </div>

      <section className="panel about-next">
        <div>
          <h2>明天，换一句试试</h2>
          <p>先不看例句，试着说「到了给我发条消息」。如果能把 Call me 换成 Text me，再接上 when you arrive，你就把今天的语块用到了新场景里。</p>
        </div>
        <button className="primary" onClick={onPractice}>回到练习台 <ArrowRight size={17} /></button>
      </section>
      <p className="reference-tip">
        <a href="https://github.com/xilu0/english-clause-typing-trainer">Original Clause Studio by xilu0</a>
        {' · 智能练习修改版'}
      </p>
    </article>
  )
}
