# Explain code blocks in Astro

Give a reader a link to line 2. Let them copy a question about it or get a short explanation beside the example. Keep your existing highlighter and static host.

```sh
npm install astro-explain-code@0.1.0
```

## One public example

In a Starlight **.mdx** page, put the import after the frontmatter and wrap one existing code fence. Keep the blank lines. The example below allows a reader to send the whole block to shared AI providers after preview. **Omit `shared` for local use.** Omit `recipe` to hide the reusable example.

~~~~mdx
import Explain from 'astro-explain-code'

<Explain id="cache" shared recipe>

```js
const seen = new Map([['fern', 0]])
const count = seen.get('fern') ?? 1
console.log(count)
```

</Explain>
~~~~

Build your site as usual. Click line **2** and copy the line link. Open it in another tab. It should land on line 2 with zero model requests. Select **Explain code** to inspect the prompt. Try the same block with JavaScript disabled. The code should still be readable.

Here the result is `0`. The fallback applies only to `null` or `undefined`. Use a known result to check the explanation.

## One static file

Open `node_modules/astro-explain-code/try.html` in a browser. The editor runs offline. Paste a public example. Save a standalone HTML file or a Starlight MDX page. Static HTML includes its own styles and script. Use a stable address on an HTTPS site to share links or enable sending. A local file works for preview and copying.

To try the editor without a project, download the package in an empty folder, unpack it, and open `package/try.html`.

```sh
npm pack astro-explain-code@0.1.0 --ignore-scripts
tar -xf astro-explain-code-0.1.0.tgz package/try.html
```

## Scope and privacy

- Omit `shared` for a local prompt and link only. Keep it off for internal material. Use **Send to 4O2** only for examples cleared for sharing. This sends the instruction and **whole displayed block** over HTTPS to 4o2.org. Several AI providers may receive both and have their own retention rules. The 4O2 gateway keeps operational metadata without storing prompt or reply bodies. [Privacy](https://4o2.org/privacy)
- The optional shared turn uses the bundled 4O2 v2.0.1 client. No key, account or application backend. Limited capacity. The component permits one attempt per block per page load. The gateway can change providers. Check answers against the code. If the pool is busy or a reply is incomplete, use **Copy prompt**. Cancelling can still spend capacity.
- Set `recipe` to show the removable MDX example inside the disclosure. It contains fixed sample code. No tracking, counters, injected backlinks or automatic submissions.
- Choose a unique lowercase `id` such as `cache` (letters, digits and dashes, up to 48 characters, starting with a letter). Reserve `#cache` and `#cache-L1`, etc. The line link omits the query string. Publish on a public path without personal data. Line numbers move as you edit. Use a versioned page for durable references.
- Selecting a line numbers the whole block in the preview. The request contains the instruction and the example you see there. The browser can also send the site's origin. Check public code and licensing before sharing. Never include secrets. The request can use shared capacity, even if the answer is wrong. Use an author-written note for predictable answers on busy pages.

## Plain Astro

```astro
---
import { Code } from 'astro:components'
import Explain from 'astro-explain-code'
---
<Explain id="zero"><Code code="console.log(0 ?? 1)" lang="js" /></Explain>
```

This is an Astro component. Import it directly. No global plugin, theme change, or application service. Tested with Astro 7.5.2, Starlight 0.43.3 and Node 24 on a static build. Use one plain Shiki or Expressive Code block of up to 80 lines. Use MDX or an Astro page. Plain Markdown needs conversion. Unsupported markup can leave just the original block. Avoid hidden content, rich annotations, editors, nested blocks or dynamic code. Keep the JSON pair within 16,384 UTF-8 bytes. The page must allow its built scripts and styles, and `connect-src https://4o2.org` for shared replies. Copying needs a secure context or manual selection.

To remove, unwrap the fence, delete the import and uninstall the package. MIT · contact@4o2.org
