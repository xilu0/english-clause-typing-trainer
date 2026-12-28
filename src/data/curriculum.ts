/// <reference types="vite/client" />

import { songItems, type Item, type Song } from '../model'
import index from './curriculum.json'

interface Module {
  id: string
  categoryId: string
  title: string
  category: string
  scene: 'both' | 'tech' | 'daily'
  description: string
  speakingCues?: string[]
  items: Item[]
}

const moduleFiles = import.meta.glob<Module>('./curriculum/**/*.json', {
  eager: true,
  import: 'default',
})

export function songModule(song: Song): Module {
  return {
    id: song.id,
    categoryId: 'music',
    title: song.title,
    category: '我的歌词',
    scene: 'daily',
    description: '按歌词顺序逐行练习。',
    items: songItems(song),
  }
}

const modules = index.modules.map((path) => {
  const module = moduleFiles['./curriculum/' + path]
  if (!module) throw Error('Missing curriculum module: ' + path)
  return module
})

export const builtInItems = modules.flatMap(module => module.items)
export default { ...index, modules }
