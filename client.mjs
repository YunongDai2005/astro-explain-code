import { ask } from './4o2.mjs'
import { question, byteLength } from './question.mjs'

// Only a single, explicitly enclosed, static Shiki or Expressive Code block.
// Read the displayed tokens before adding empty line anchors. Never scan the page.
function publicLines(host) {
  const blocks = host.querySelectorAll('pre')
  if (blocks.length !== 1 || host.querySelector('form, input, textarea, [contenteditable], astro-explain-code')) return
  const one = blocks[0].querySelector(':scope > code')
  if (!one || one.querySelector('[hidden],[aria-hidden="true"],script,style,template')) return
  const rows = Array.from(one.children)
  if (!rows.length || rows.length > 80) return
  const shiki = rows.every(r => r.matches('span.line'))
  const expressive = rows.every(r => r.matches('div.ec-line'))
  if (!shiki && !expressive) return
  const lines = rows.map(r => shiki ? r : r.querySelector(':scope > .code'))
  if (lines.some(r => !r || r.id || r.querySelector(':not(span,br)') ||
    (r.textContent !== '\n' && /[\r\n]/.test(r.textContent)))) return
  if ([one, ...one.querySelectorAll('span,div')].some(el => {
    const style = getComputedStyle(el)
    return style.display === 'none' || style.visibility !== 'visible' || style.opacity === '0'
  })) return
  return lines
}
function make(tag, label, cls) {
  const el = document.createElement(tag)
  if (label) el.textContent = label
  if (cls) el.className = cls
  return el
}
function action(label, handle, cls) {
  const el = make('button', label, cls)
  el.type = 'button'
  el.addEventListener('click', handle)
  return el
}
function field(label, rows) {
  const el = make('textarea')
  el.setAttribute('aria-label', label)
  el.rows = rows
  el.readOnly = true
  el.autocomplete = 'off'
  el.spellcheck = false
  return el
}

class ExplainCode extends HTMLElement {
  connectedCallback() {
    // Allow the parser to finish an inline component or a client-side page swap.
    this.frame = requestAnimationFrame(() => {
      if (!this.isConnected) return
      if (!this.installed) this.install()
      this.resume?.()
    })
  }
  disconnectedCallback() {
    cancelAnimationFrame(this.frame)
    this.pause?.()
  }
  install() {
    const id = this.dataset.block
    const lines = publicLines(this)
    if (!id || !/^[a-z][a-z0-9-]{0,47}$/.test(id) || !lines ||
        document.querySelectorAll('astro-explain-code[data-block="' + id + '"]').length !== 1 ||
        document.getElementById(id) || lines.some((_, i) => document.getElementById(id + '-L' + (i + 1)))) return
    // Expressive Code puts a literal LF inside an empty row. Each row contributes one line.
    const source = () => lines.map(l => l.textContent === '\n' ? '' : l.textContent).join('\n')
    const code = source()
    if (!code.trim()) return
    this.id = id
    const shared = this.dataset.shared === 'yes'
    const ui = make('div', '', 'aec-ui')
    const controls = make('div', '', 'aec-strip')
    const title = make('span', '', 'aec-title')
    const status = make('p', '', 'aec-sub')
    status.setAttribute('role', 'status')
    const body = make('div', '', 'aec-body')
    body.hidden = true
    const buttons = make('div', '', 'aec-strip')
    const prompt = field('Exact instruction and public code', Math.min(lines.length + 5, 12))
    const reply = make('div', '', 'aec-reply')
    reply.setAttribute('role', 'status')
    const notice = make('p', '', 'aec-sub')
    const fallback = field('Select and copy', 2)
    fallback.hidden = true
    let focus = 0, used = false, pending, pair, revision = 0
    const secure = isSecureContext && /^https?:$/.test(location.protocol)
    const cancel = () => {
      if (!pending) return
      pending.abort()
      pending = null
      stop.hidden = true
      reply.textContent = 'Stopped. The request may already have reached a provider.'
    }
    async function copy(value, label) {
      const version = ++revision
      fallback.hidden = true
      try {
        await navigator.clipboard.writeText(value)
        if (version === revision) status.textContent = label + ' copied.'
      } catch {
        if (version !== revision) return
        fallback.value = value
        fallback.hidden = false
        fallback.focus()
        fallback.select()
        status.textContent = 'Copy the selected text manually.'
      }
    }
    const toggle = action('Explain code', () => {
      body.hidden = !body.hidden
      toggle.setAttribute('aria-expanded', String(!body.hidden))
      toggle.textContent = body.hidden ? 'Explain code' : 'Close'
      if (body.hidden) cancel()
    })
    toggle.setAttribute('aria-expanded', 'false')
    const link = action('Copy link', () => {
      const url = new URL(location.href)
      url.search = url.username = url.password = ''
      url.hash = id + (focus ? '-L' + focus : '')
      copy(url.href, 'Link')
    })
    link.hidden = !/^https?:$/.test(location.protocol)
    const reset = action('All lines', () => { location.hash = id })
    const stop = action('Stop', cancel)
    stop.hidden = true
    const send = action('Send to 4O2', async event => {
      if (!event.isTrusted || used || pending || send.disabled || body.hidden || !shared || !secure || !this.isConnected) return
      if (code !== source() || lines.some(l => !this.contains(l)) ||
          prompt.value !== pair.join('\n\n')) {
        reply.textContent = 'This block changed. Reload the page before sending.'
        return
      }
      const job = pending = new AbortController()
      used = send.disabled = true
      stop.hidden = false
      reply.textContent = 'Waiting for a complete answer…'
      const timer = setTimeout(() => job.abort(), 18000)
      try {
        const { outputText } = await ask(pair[0], pair[1], { signal: job.signal })
        if (pending === job && this.isConnected && !job.signal.aborted && source() === code) {
          reply.textContent = outputText.length <= 2400
            ? 'AI explanation · check against the code\n' + outputText
            : 'The reply was too long. Use Copy prompt.'
        } else if (pending === job) reply.textContent = 'The example changed. Discarded the reply.'
      } catch (error) {
        if (pending === job) reply.textContent = (error.status === 429 ? 'Shared pool busy.' :
          job.signal.aborted ? 'Timed out.' : 'No complete answer.') + ' Use Copy prompt.'
      } finally {
        clearTimeout(timer)
        if (pending === job) pending = null
        stop.hidden = true
        send.textContent = 'Shared turn used'
      }
    }, 'aec-send')
    controls.append(title, reset, link, toggle)
    buttons.append(action('Copy prompt', () => copy(prompt.value, 'Prompt')))
    if (shared) buttons.append(send, stop)
    body.append(prompt, notice, buttons, reply)
    if (this.dataset.recipe === 'yes') {
      const how = make('details')
      const snippet = field('Astro MDX example', 7)
      const mdx = 'import Explain from "astro-explain-code"\n\n<Explain id="sample">\n\n```js\nconsole.log(1 + 2)\n```\n\n</Explain>'
      snippet.value = mdx
      how.append(make('summary', 'How this block works'),
        make('p', 'Install with npm i astro-explain-code@0.1.0. Wrap one fence in MDX. Add shared only for public code approved for several providers.', 'aec-sub'),
        snippet, action('Copy MDX', () => copy(mdx, 'MDX')))
      body.append(how)
    }
    ui.append(controls, body, status, fallback)
    this.append(ui)
    for (const [i, row] of lines.entries()) {
      const n = String(i + 1)
      row.classList.add('aec-row')
      row.id = id + '-L' + n
      const a = make('a', '', 'aec-num')
      a.dataset.n = n
      a.href = '#' + row.id
      a.setAttribute('aria-label', 'Select line ' + n)
      a.setAttribute('data-astro-prefetch', 'false')
      row.prepend(a)
    }
    const update = () => {
      const hash = location.hash.slice(1)
      const next = lines.findIndex(l => l.id === hash) + 1
      if (this.installed && next === focus) return
      cancel()
      ++revision
      focus = next
      lines.forEach((l, i) => {
        const selected = i + 1 === focus
        l.classList.toggle('aec-focus', selected)
        l.firstElementChild?.setAttribute('aria-current', selected ? 'location' : 'false')
      })
      reset.hidden = !focus
      fallback.hidden = true
      status.textContent = reply.textContent = ''
      title.textContent = focus ? 'Line ' + focus : 'Pick a line'
      link.textContent = focus ? 'Copy line link' : 'Copy link'
      pair = question(code, focus)
      prompt.value = pair.join('\n\n')
      const size = byteLength(pair)
      send.disabled = used || size > 16384 || !secure
      notice.textContent = shared ? (!secure ? 'Serve on HTTPS or localhost to send. You can still copy.' :
        size > 16384 ? 'Over the 16,384 byte limit. Copy the prompt instead.' :
        '4o2.org may send this instruction and the whole block to several AI providers. One try per block per page load.') :
        'Copy this prompt to an assistant you trust. This block works locally.'
    }
    this.resume = () => {
      window.addEventListener('hashchange', update)
      update()
      const target = lines.find(l => l.id === location.hash.slice(1))
      if (target) target.scrollIntoView({block: 'center'})
      this.installed = true
    }
    this.pause = () => {
      window.removeEventListener('hashchange', update)
      cancel()
    }
  }
}
if (!customElements.get('astro-explain-code')) customElements.define('astro-explain-code', ExplainCode)
