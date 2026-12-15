import { useRef, useState } from 'react'
import { Copy, Ellipsis, Facebook, MessagesSquare } from 'lucide-react'
import { QRCodeSVG } from 'qrcode.react'
import { shareLinks } from '../services/share'

export function SharePanel() {
  const [showCode, setShowCode] = useState(false)
  const [message, setMessage] = useState('')
  const link = useRef<HTMLInputElement>(null)
  const title = document.title
  const { url, x, facebook } = shareLinks(window.location.href, title)

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(url)
      setMessage('链接已复制')
    } catch {
      link.current?.focus()
      link.current?.select()
      setMessage('请手动复制上方链接')
    }
  }

  async function shareMore() {
    setMessage('')
    try {
      await navigator.share({ title, url })
    } catch (error) {
      if (error instanceof Error && error.name === 'AbortError') return
      setMessage('无法打开系统分享，请复制链接。')
    }
  }

  return (
    <>
      <div className="share-options">
        <button aria-expanded={showCode} onClick={() => setShowCode(!showCode)}>
          <MessagesSquare className="share-wechat" aria-hidden="true" />
          微信
        </button>
        <a
          href={x}
          target="_blank"
          rel="noopener noreferrer"
          aria-label="分享到 X（在新标签页打开）"
        >
          <svg className="share-x" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
            <path fillRule="evenodd" d="M2 2h6.3l5 6.7L19.2 2h2.3l-7.1 8.1L23 22h-6.3l-5.5-7.5L4.6 22H2.3l7.8-8.9L2 2Zm3.2 1.6 12.3 16.8h2.3L7.5 3.6Z" />
          </svg>
          X
        </a>
        <a
          href={facebook}
          target="_blank"
          rel="noopener noreferrer"
          aria-label="分享到 Facebook（在新标签页打开）"
        >
          <Facebook className="share-facebook" fill="currentColor" strokeWidth={0} aria-hidden="true" />
          Facebook
        </a>
        {typeof navigator.share === 'function' && (
          <button onClick={shareMore}>
            <Ellipsis aria-hidden="true" />
            更多
          </button>
        )}
      </div>
      {showCode && (
        <div className="share-code">
          <QRCodeSVG value={url} size={168} marginSize={4} title="句练网站二维码" />
          <p>用微信扫码打开句练，再转发给好友。</p>
          <p>也可以复制下方链接，粘贴到微信。</p>
        </div>
      )}
      <div className="share-link">
        <input
          ref={link}
          aria-label="网站链接"
          value={url}
          readOnly
          onFocus={(e) => e.target.select()}
        />
        <button onClick={copyLink}>
          <Copy size={15} aria-hidden="true" />
          复制链接
        </button>
      </div>
      <p className="share-status" role="status">{message}</p>
    </>
  )
}
