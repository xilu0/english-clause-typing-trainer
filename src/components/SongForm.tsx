import { useState } from 'react'
import type { Song } from '../model'

export default function SongForm({ onAdd }: { onAdd: (song: Song) => void }) {
  const [error, setError] = useState('')
  return (
    <form className="song-form" onSubmit={(event) => {
      event.preventDefault()
      const data = new FormData(event.currentTarget)
      try {
        onAdd({
          id: 'song-' + Date.now().toString(36),
          title: String(data.get('title')).trim(),
          lyrics: String(data.get('lyrics')),
        })
      } catch (err) {
        setError(err instanceof Error ? err.message : '无法添加歌曲。')
      }
    }}>
      <label htmlFor="song-title">歌名</label>
      <input id="song-title" name="title" required placeholder="Take Me to Your Heart" />
      <label htmlFor="song-lyrics">英文歌词 · 每行一句</label>
      <textarea
        id="song-lyrics"
        name="lyrics"
        rows={8}
        required
        placeholder="可在每句后加中文提示，例如&#10;A new day begins | 新的一天开始了。"
      />
      <p>空行会跳过，重复的歌词会保留。歌曲保存在当前浏览器中，也会随备份导出。</p>
      {error && <p role="alert">{error}</p>}
      <button className="primary" type="submit">保存并练习</button>
    </form>
  )
}
