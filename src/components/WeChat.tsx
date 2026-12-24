import { CirclePlay, Download, Heart, MessageCirclePlus } from 'lucide-react'
import channel from '../../static/images/wechat-channel-qr.jpg'
import personal from '../../static/images/wechat-personal-qr.png'
import payment from '../../static/images/wechat-pay-qr.png'

const codes = [
  {
    label: '关注视频号',
    icon: CirclePlay,
    image: channel,
    alt: 'AI工程师学英语的微信视频号二维码',
    description: '关注「AI工程师学英语」，看看我平时怎么练英语。',
  },
  {
    label: '加我微信',
    icon: MessageCirclePlus,
    image: personal,
    alt: 'AI工程师学英语的个人微信二维码',
    description: '聊聊学习方法，或告诉我你想在句练里练什么。',
  },
  {
    label: '打赏作者',
    icon: Heart,
    image: payment,
    alt: 'AI工程师学英语的微信收款码',
    description: '如果句练对你有帮助，欢迎请我喝杯咖啡。打赏金额随意。',
  },
]

export type WeChatCode = (typeof codes)[number]

export function WeChatFooter({
  expanded,
  onOpen,
}: {
  expanded: boolean
  onOpen: (code: WeChatCode) => void
}) {
  return (
    <footer className={expanded ? 'wechat-footer expanded' : 'wechat-footer'}>
      <strong>和「AI工程师学英语」一起练</strong>
      {expanded && <p>用微信扫一扫，或点击二维码放大、保存图片。</p>}
      <div className="wechat-actions">
        {codes.map((code) => (
          <button
            key={code.label}
            className={expanded ? 'panel' : ''}
            aria-label={code.label}
            aria-haspopup="dialog"
            onClick={() => onOpen(code)}
          >
            <span className="wechat-label"><code.icon size={16} aria-hidden="true" />{code.label}</span>
            {expanded && (
              <>
                <img src={code.image} alt={code.alt} loading="lazy" />
                <span>{code.description}</span>
              </>
            )}
          </button>
        ))}
      </div>
    </footer>
  )
}

export function WeChatPanel({ code }: { code: WeChatCode }) {
  return (
    <div className="wechat-panel">
      <p>{code.description}</p>
      <img src={code.image} alt={code.alt} />
      <p>用微信扫码，或先保存图片，再在微信「扫一扫」里点「相册」。</p>
      <a href={code.image} download={code.alt}>
        <Download size={16} aria-hidden="true" />保存二维码
      </a>
    </div>
  )
}
