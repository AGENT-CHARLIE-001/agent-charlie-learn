import { memo, useRef, useState, type ReactNode } from 'react'
import { Expand, Minus, Plus, X } from 'lucide-react'
import { createLowlight } from 'lowlight'
import python from 'highlight.js/lib/languages/python'
import dockerfile from 'highlight.js/lib/languages/dockerfile'
import bash from 'highlight.js/lib/languages/bash'
import javascript from 'highlight.js/lib/languages/javascript'
import typescript from 'highlight.js/lib/languages/typescript'
import json from 'highlight.js/lib/languages/json'

const syntax = createLowlight({ python, bash, dockerfile, javascript, typescript, json })
const languages = new Map(
  Object.entries({
    py: 'python',
    dockerfile: 'dockerfile',
    sh: 'bash',
    js: 'javascript',
    jsx: 'javascript',
    ts: 'typescript',
    tsx: 'typescript',
    json: 'json',
  }),
)

// Only emit text and spans. Never insert user code as HTML.
function tokens(nodes: ReturnType<typeof syntax.highlight>['children']): ReactNode {
  return nodes.map((node, i) => {
    if (node.type === 'text') return node.value
    if (node.type !== 'element') return null
    const classes = node.properties.className
    return (
      <span key={i} className={Array.isArray(classes) ? classes.join(' ') : undefined}>
        {tokens(node.children)}
      </span>
    )
  })
}

export const CodePreview = memo(function CodePreview({ name, text }: { name: string; text: string }) {
  const language = languages.get(name.toLowerCase().split('.').pop()!)
  return (
    <pre tabIndex={0} role="region" aria-label={name}>
      <code>{language ? tokens(syntax.highlight(language, text).children) : text}</code>
    </pre>
  )
})

export function ImagePreview({ name, src }: { name: string; src: string }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [zoom, setZoom] = useState(2)
  const [broken, setBroken] = useState(false)
  if (broken) return <p role="alert">Image preview unavailable. Check the original file.</p>
  return (
    <>
      <button
        type="button"
        className="thumbnail"
        aria-label={'Enlarge ' + name}
        onClick={() => {
          setZoom(2)
          dialog.current?.showModal()
        }}
      >
        <img src={src} alt={name} onError={() => setBroken(true)} />
        <span>
          <Expand /> Enlarge
        </span>
      </button>
      <dialog ref={dialog} aria-label={name}>
        <div className="flex justify-between items-center gap-1">
          <button
            type="button"
            aria-label="Zoom out"
            disabled={zoom === 1}
            onClick={() => setZoom(zoom - 1)}
          >
            <Minus />
          </button>
          <output>{zoom * 100}%</output>
          <button
            type="button"
            aria-label="Zoom in"
            disabled={zoom === 5}
            onClick={() => setZoom(zoom + 1)}
          >
            <Plus />
          </button>
          <button type="button" aria-label="Close image" onClick={() => dialog.current?.close()}>
            <X />
          </button>
        </div>
        <div className="pan" tabIndex={0}>
          <img src={src} alt={name} style={{ width: zoom * 100 + '%' }} />
        </div>
      </dialog>
    </>
  )
}
