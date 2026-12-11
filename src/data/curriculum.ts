/// <reference types="vite/client" />

import type { Item } from '../model'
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

export default {
  ...index,
  modules: index.modules.map((path) => {
    const module = moduleFiles['./curriculum/' + path]
    if (!module) throw Error('Missing curriculum module: ' + path)
    return module
  }),
}
