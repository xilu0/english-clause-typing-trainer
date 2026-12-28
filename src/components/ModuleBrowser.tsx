import { useEffect, useId, useMemo, useState } from 'react'
import { ChevronRight, Layers3, Music2, Plus, Repeat2, Workflow } from 'lucide-react'
import curriculum from '../data/curriculum'
import type { State } from '../model'

type Module = (typeof curriculum.modules)[number]
type Category = {
  id: string
  title: string
  children?: Category[]
}

const moduleIcons = [Layers3, Workflow, Repeat2]

type CategoryGroup = {
  id: string
  title: string
  modules: { module: Module; iconIndex: number }[]
  subcategories: CategoryGroup[]
  count: number
}

function buildCategory(
  { id, title, children = [] }: Category,
  cards: CategoryGroup['modules'],
): CategoryGroup {
  const modules = cards.filter(({ module }) => module.categoryId === id)
  const subcategories = children.map((child) => buildCategory(child, cards))
  return {
    id,
    title,
    modules,
    subcategories,
    count: modules.length + subcategories.reduce((sum, category) => sum + category.count, 0),
  }
}

function categoryPath(groups: CategoryGroup[], id: string): string[] {
  for (const group of groups) {
    if (group.id === id) return [id]
    const path = categoryPath(group.subcategories, id)
    if (path.length) return [group.id, ...path]
  }
  return []
}

export function ModuleBrowser({
  modules,
  onAddSong,
  currentCategoryId,
  selectedModuleId,
  completed,
  onSelect,
}: {
  modules: Module[]
  onAddSong: () => void
  currentCategoryId: string
  selectedModuleId?: string
  completed: State['completed']
  onSelect: (module: Module) => void
}) {
  const browserId = useId()
  const categories = useMemo(() => {
    const cards = modules.map((module, index) => ({ module, iconIndex: index % moduleIcons.length }))
    return curriculum.categories.map((category) => buildCategory(category, cards))
  }, [modules])
  const [expanded, setExpanded] = useState(
    () => new Set(categoryPath(categories, currentCategoryId)),
  )

  useEffect(() => {
    const path = categoryPath(categories, currentCategoryId)
    setExpanded((current) => (
      path.every((id) => current.has(id)) ? current : new Set([...current, ...path])
    ))
  }, [currentCategoryId, categories])

  function toggle(id: string) {
    setExpanded((current) => {
      const next = new Set(current)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  function renderCategories(groups: CategoryGroup[]) {
    return (
      <ul className="module-categories">
        {groups.map(({ id, title, count, modules, subcategories }) => {
          const open = expanded.has(id)
          const contentId = browserId + '-' + encodeURIComponent(id)
          return (
            <li key={id}>
              <button
                type="button"
                className="module-category-toggle"
                aria-expanded={open}
                aria-controls={contentId}
                onClick={() => toggle(id)}
              >
                <ChevronRight size={15} aria-hidden="true" />
                <span>{title}</span>
                <small aria-label={count + ' 个模块'}>{count}</small>
              </button>
              <div id={contentId} className="module-category-content" hidden={!open}>
                {modules.length > 0 && (
                  <ul className="module-list">
                    {modules.map(({ module, iconIndex }) => {
                      const complete = module.items.filter((item) => completed[item.id]).length
                      const Icon = module.categoryId === 'music' ? Music2 : moduleIcons[iconIndex]
                      return (
                        <li key={module.id}>
                          <button
                            type="button"
                            className={id === 'basics' ? 'module-card grammar-review' : 'module-card'}
                            aria-current={module.id === selectedModuleId || undefined}
                            onClick={() => onSelect(module)}
                          >
                            <span className={'module-icon tint' + iconIndex} aria-hidden="true">
                              <Icon size={19} />
                            </span>
                            <b>{module.title}</b>
                            <small>{module.category}</small>
                            <span className="module-progress" aria-hidden="true">
                              <i style={{ width: (complete / module.items.length) * 100 + '%' }} />
                            </span>
                            <em aria-label={`已完成 ${complete} / ${module.items.length} 句`}>
                              {complete}/{module.items.length}
                            </em>
                          </button>
                        </li>
                      )
                    })}
                  </ul>
                )}
                {subcategories.length > 0 && renderCategories(subcategories)}
                {id === 'music' && (
                  <button className="module-category-toggle" type="button" onClick={onAddSong}>
                    <Plus size={15} aria-hidden="true" /> 添加歌曲
                  </button>
                )}
                {count === 0 && (
                  <p className="module-category-empty">暂无练习</p>
                )}
              </div>
            </li>
          )
        })}
      </ul>
    )
  }

  return <div className="module-browser">{renderCategories(categories)}</div>
}
