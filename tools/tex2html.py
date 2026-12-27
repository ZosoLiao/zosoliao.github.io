#!/usr/bin/env python3
"""将 AJbook/LaTeX 数学笔记 .tex 转换为带 KaTeX 公式的原生 HTML 阅读页。"""
import re
import html
import sys
import os

ENV_LABELS = {
    "definition": ("定义", "is-def"),
    "definitionstar": ("定义", "is-def"),
    "theorem": ("定理", "is-thm"),
    "theoremstar": ("定理", "is-thm"),
    "proposition": ("命题", "is-thm"),
    "lemma": ("引理", "is-thm"),
    "corollary": ("推论", "is-thm"),
    "example": ("例", "is-def"),
    "remark": ("注", "is-def"),
    "note": ("注记", "is-def"),
    "exercise": ("习题", "is-def"),
    "problem": ("问题", "is-def"),
    "claim": ("断言", "is-thm"),
    "fact": ("事实", "is-thm"),
    "keyidea": ("核心思路", "is-thm"),
    "wenxintishi": ("温馨提示", "is-def"),
}
UNNUMBERED_ENVS = {"definitionstar", "theoremstar", "keyidea", "wenxintishi"}

ACCENTS = {
    r'\"o': 'ö', r'\"O': 'Ö', r'\"u': 'ü', r'\"U': 'Ü', r'\"a': 'ä', r'\"A': 'Ä',
    r'\"e': 'ë', r'\"i': 'ï', r"\'e": 'é', r"\'a": 'á', r"\'o": 'ó', r"\'u": 'ú',
    r"\`e": 'è', r"\`a": 'à', r'\^e': 'ê', r'\^o': 'ô', r'\~n': 'ñ',
    r'\L{}': 'Ł', r'\L ': 'Ł ', r'\L': 'Ł', r'\l{}': 'ł', r'\o{}': 'ø',
    r'\ss{}': 'ß', r'\ss': 'ß', r'\S': '§',
}

def strip_comments(tex):
    out = []
    for line in tex.splitlines():
        buf = []
        i = 0
        while i < len(line):
            ch = line[i]
            if ch == '%' and (i == 0 or line[i - 1] != '\\'):
                break
            buf.append(ch)
            i += 1
        out.append(''.join(buf))
    return '\n'.join(out)

def extract_braced(s, start):
    """start points to '{'. Returns (content, end_index_after_brace)."""
    if start >= len(s) or s[start] != '{':
        return None, start
    depth = 0
    i = start
    while i < len(s):
        if s[i] == '{' and (i == 0 or s[i - 1] != '\\'):
            depth += 1
        elif s[i] == '}' and (i == 0 or s[i - 1] != '\\'):
            depth -= 1
            if depth == 0:
                return s[start + 1:i], i + 1
        i += 1
    return s[start + 1:], len(s)

def extract_bracketed(s, start):
    if start >= len(s) or s[start] != '[':
        return None, start
    depth = 0
    i = start
    while i < len(s):
        if s[i] == '[':
            depth += 1
        elif s[i] == ']':
            depth -= 1
            if depth == 0:
                return s[start + 1:i], i + 1
        i += 1
    return None, start

def format_inline(text, math_store, pdf_name):
    # Replace \Lang in text? Only inside math usually, keep safe
    def stash_math(m):
        raw = m.group(0)
        key = f"\x00M{len(math_store)}\x00"
        math_store.append(raw)
        return key

    # Protect display/inline math carefully
    text = re.sub(r'\\begin\{(align\*?|equation\*?|gather\*?)\}.*?\\end\{\1\}', stash_math, text, flags=re.S)
    text = re.sub(r'\$\$.*?\$\$', stash_math, text, flags=re.S)
    text = re.sub(r'\\\[.*?\\\]', stash_math, text, flags=re.S)
    text = re.sub(r'\\\(.*?\\\)', stash_math, text, flags=re.S)
    # Single $...$ (avoid escaped \$)
    text = re.sub(r'(?<!\\)\$(?!\$)(?:\\.|[^$\\])+(?<!\\)\$', stash_math, text)

    # Escape HTML outside math
    text = html.escape(text, quote=False)

    # 先移除字号与排版控制命令，避免 \LARGE 被重音规则 \L 误替换为 Ł
    text = re.sub(r'\\(Huge|huge|LARGE|Large|large|normalsize|small|footnotesize|scriptsize|tiny|bigskip|medskip|smallskip|centering|leavevmode|clearpage|cleardoublepage|newpage|tableofcontents|frontmatter|mainmatter|backmatter|maketitle)\b', '', text)
    text = re.sub(r'\\hspace\*?\{[^}]*\}', '&ensp;', text)
    text = re.sub(r'\\vspace\*?\{[^}]*\}', '', text)
    text = re.sub(r'\\input\{[^}]*\}', '', text)
    text = re.sub(r'\\include\{[^}]*\}', '', text)

    # Accents and simple macros
    for k, v in ACCENTS.items():
        text = text.replace(html.escape(k, quote=False), v)
    text = text.replace('``', '“').replace("''", '”')
    text = text.replace('---', '—').replace('--', '–')
    text = text.replace('~', '&nbsp;')
    text = text.replace(r'\enspace', '&ensp;').replace(r'\quad', '&emsp;').replace(r'\qquad', '&emsp;&emsp;')
    text = text.replace(r'\&', '&amp;').replace(r'\%', '%').replace(r'\_', '_').replace(r'\#', '#').replace(r'\$', '$')
    text = text.replace(r'\noindent', '').replace(r'\ignorespaces', '').replace(r'\hfill', '')
    text = text.replace(r'\par', ' ')
    text = re.sub(r'\\\\\s*\[[^\]]*\]', '<br>', text)
    text = text.replace(r'\\', '<br>')
    text = re.sub(r'\\thispagestyle\{[^}]*\}', '', text)
    text = re.sub(r'\\includegraphics(?:\[[^\]]*\])?\{([^}]*)\}', r'<img class="math-fig" src="\1" alt="示意图" loading="lazy">', text)
    text = re.sub(r'\\label\{[^}]*\}', '', text)
    text = re.sub(r'\\(ref|eqref)\{([^}]*)\}', r'<code>\2</code>', text)
    # 多次展开以支持 \textbf{... \mbox{...} ...} 或内含公式占位符
    for _ in range(3):
        text = re.sub(r'\\(mathrm|text|textrm|mbox)\{([^{}]*)\}', r'\2', text)
        text = re.sub(r'\\(textbf|thmheiti)\{([^{}]*)\}', r'<strong>\2</strong>', text)
        text = re.sub(r'\\(textit|emph)\{([^{}]*)\}', r'<em>\2</em>', text)
        text = re.sub(r'\\texttt\{([^{}]*)\}', r'<code>\1</code>', text)
    text = re.sub(r'\{\\em\s+([^{}]*)\}', r'<em>\1</em>', text)
    text = re.sub(r'\{\\bfseries\s+([^{}]*)\}', r'<strong>\1</strong>', text)
    text = re.sub(r'\{\\itshape\s+([^{}]*)\}', r'<em>\1</em>', text)
    text = re.sub(r'\\href\{([^}]*)\}\{([^{}]*)\}', r'<a href="\1" target="_blank" rel="noopener">\2</a>', text)
    text = re.sub(r'\\url\{([^}]*)\}', r'<a href="\1" target="_blank" rel="noopener">\1</a>', text)
    # 清理类似 {\LARGE 标题} 剥离命令后残留的最外层花括号
    if re.fullmatch(r'\{\s*[^\\{}]+\s*\}', text.strip()):
        text = text.strip()[1:-1].strip()

    # Restore math (HTML-escaped only for <, >, &)
    def restore_math(m):
        idx = int(m.group(1))
        raw = math_store[idx]
        # Convert align*/equation*/gather* to $$ \begin{aligned}...\end{aligned} $$ for KaTeX
        am = re.match(r'\\begin\{(align\*?|gather\*?)\}(.*?)\\end\{\1\}', raw, re.S)
        if am:
            env = am.group(1)
            inner = am.group(2).strip()
            inner_env = 'aligned' if 'align' in env else 'gathered'
            raw = f'$$\\begin{{{inner_env}}}\n{inner}\n\\end{{{inner_env}}}$$'
        em = re.match(r'\\begin\{equation\*?\}(.*?)\\end\{equation\*?\}', raw, re.S)
        if em:
            raw = f'$${em.group(1).strip()}$$'
        # Escape < > & inside HTML safely so KaTeX reads original LaTeX
        return html.escape(raw, quote=False)

    text = re.sub(r'\x00M(\d+)\x00', restore_math, text)
    return text

def convert_tabular(body, math_store, pdf_name):
    # Strip column spec like {ccc}
    body = body.strip()
    if body.startswith('{'):
        _, end = extract_braced(body, 0)
        body = body[end:]
    body = re.sub(r'\\hline|\\toprule|\\midrule|\\bottomrule', '', body)
    rows = [r.strip() for r in re.split(r'\\\\', body) if r.strip()]
    html_rows = []
    for row in rows:
        cells = [format_inline(c.strip(), math_store, pdf_name) for c in row.split('&')]
        html_rows.append('<tr>' + ''.join(f'<td>{c}</td>' for c in cells) + '</tr>')
    return '<table class="math-table">' + ''.join(html_rows) + '</table>'

def convert_body(tex, pdf_name):
    # Remove frontmatter/cover/toc commands before first chapter
    start = tex.find(r'\begin{document}')
    end = tex.rfind(r'\end{document}')
    if start != -1:
        tex = tex[start + len(r'\begin{document}'):end if end != -1 else len(tex)]
    tex = strip_comments(tex)
    # 剥离 \renewcommand{\labelenumi}{...}（支持嵌套花括号）
    def strip_renewcommand(s):
        out = []
        i = 0
        key = r'\renewcommand'
        while i < len(s):
            idx = s.find(key, i)
            if idx == -1:
                out.append(s[i:])
                break
            out.append(s[i:idx])
            j = idx + len(key)
            while j < len(s) and s[j] in ' \t':
                j += 1
            if j < len(s) and s[j] == '{':
                _, j = extract_braced(s, j)
                while j < len(s) and s[j] in ' \t':
                    j += 1
                if j < len(s) and s[j] == '{':
                    _, j = extract_braced(s, j)
                i = j
            else:
                out.append(key)
                i = idx + len(key)
        return ''.join(out)
    tex = strip_renewcommand(tex)
    tex = re.sub(r'\\thispagestyle\{[^}]*\}', '', tex)
    tex = re.sub(r'\\input\{[^}]*\}', '', tex)
    tex = re.sub(r'\\include\{[^}]*\}', '', tex)
    tex = tex.replace(r'\\exsection', r'\\subsection*{习题精粹}')

    # First replace tikzpicture and tabular environments with placeholders
    blocks = []
    def stash_block(html_str):
        k = f"\n\n\x00B{len(blocks)}\x00\n\n"
        blocks.append(html_str)
        return k

    math_store = []
    tex = re.sub(
        r'\\begin\{tikzpicture\}.*?\\end\{tikzpicture\}',
        lambda m: stash_block(
            f'<div class="math-diagram-note">此处原稿包含 TikZ 示意图，'
            f'<a href="{pdf_name}" target="_blank" rel="noopener">点此查看 PDF 原图</a>。</div>'
        ),
        tex,
        flags=re.S
    )
    # Unwrap \resizebox{...}{...}{...} keeping its inner content (typically tabular)
    def unwrap_resizebox(s):
        out = []
        i = 0
        key = r'\resizebox'
        while True:
            idx = s.find(key, i)
            if idx == -1:
                out.append(s[i:])
                break
            out.append(s[i:idx])
            j = idx + len(key)
            while j < len(s) and s[j] in ' \t\n':
                j += 1
            _, j = extract_braced(s, j)
            while j < len(s) and s[j] in ' \t\n':
                j += 1
            _, j = extract_braced(s, j)
            while j < len(s) and s[j] in ' \t\n':
                j += 1
            inner, j = extract_braced(s, j)
            if inner is not None:
                out.append(inner)
                i = j
            else:
                out.append(key)
                i = idx + len(key)
        return ''.join(out)
    tex = unwrap_resizebox(tex)
    # Expand \exsection macro used in 数学分析下
    tex = re.sub(r'\\exsection\b', r'\\subsection*{习题精粹}', tex)

    tex = re.sub(
        r'\\begin\{tabular\}(.*?)\\end\{tabular\}',
        lambda m: stash_block(convert_tabular(m.group(1), math_store, pdf_name)),
        tex,
        flags=re.S
    )

    # Tokenize structural markers sequentially
    env_names = '|'.join(list(ENV_LABELS.keys()) + ['ProofX', 'proof', 'solution', 'enumerate', 'itemize', 'center'])
    token_re = re.compile(
        r'\\(chapter|section|subsection)\*?\s*\{'
        r'|\\setcounter\{chapter\}\{(\d+)\}'
        rf'|\\begin\{{({env_names})\}}'
        rf'|\\end\{{({env_names})\}}'
        r'|\\item(?:\s*\[[^\]]*\])?'
    )

    ch_num = 0
    sec_num = 0
    sub_num = 0
    env_num = 0
    toc = []
    toc_probs = []
    out = []
    list_stack = []
    pos = 0

    def emit_paragraphs(chunk):
        chunk = chunk.strip()
        if not chunk:
            return
        # Split on blank lines, keeping block placeholders standalone
        parts = re.split(r'\n\s*\n', chunk)
        for p in parts:
            p = p.strip()
            if not p:
                continue
            bm = re.fullmatch(r'\x00B(\d+)\x00', p)
            if bm:
                out.append(blocks[int(bm.group(1))])
                continue
            rendered = format_inline(p, math_store, pdf_name).strip()
            if not rendered:
                continue
            # If it's a pure display math block, don't wrap in <p>
            if re.fullmatch(r'\s*\$\$.*\$\$\s*', rendered, re.S):
                out.append(rendered.strip())
            elif list_stack and list_stack[-1]['in_item']:
                out.append(rendered)
            else:
                out.append(f'<p>{rendered}</p>')

    while pos < len(tex):
        m = token_re.search(tex, pos)
        if not m:
            emit_paragraphs(tex[pos:])
            break
        emit_paragraphs(tex[pos:m.start()])
        full = m.group(0)
        pos = m.end()

        if m.group(1):  # chapter/section/subsection
            kind = m.group(1)
            starred = '*' in full
            title_raw, new_pos = extract_braced(tex, pos - 1)
            pos = new_pos
            title_html = format_inline(title_raw.strip(), math_store, pdf_name)
            if kind == 'chapter':
                if not starred:
                    ch_num += 1
                    sec_num = 0
                    sub_num = 0
                    env_num = 0
                    aid = f'ch-{ch_num}'
                    toc.append(('ch', aid, f'第 {ch_num} 章 · {title_html}'))
                    out.append(f'<h2 class="math-ch" id="{aid}"><span class="ch-num">CHAPTER {ch_num}</span>{title_html}</h2>')
                else:
                    aid = f'ch-star-{len(toc)}'
                    toc.append(('ch', aid, title_html))
                    out.append(f'<h2 class="math-ch" id="{aid}">{title_html}</h2>')
            elif kind == 'section':
                if not starred:
                    sec_num += 1
                    sub_num = 0
                    env_num = 0
                    aid = f'sec-{ch_num}-{sec_num}'
                    num = f'{ch_num}.{sec_num}' if ch_num else f'{sec_num}'
                    toc.append(('sec', aid, f'{num} {title_html}'))
                    out.append(f'<h3 class="math-sec" id="{aid}"><span class="sec-num">{num}</span>{title_html}</h3>')
                else:
                    aid = f'sec-star-{len(toc)}'
                    toc.append(('sec', aid, title_html))
                    out.append(f'<h3 class="math-sec" id="{aid}">{title_html}</h3>')
            elif kind == 'subsection':
                if not starred:
                    sub_num += 1
                    aid = f'sub-{ch_num}-{sec_num}-{sub_num}'
                    num = f'{ch_num}.{sec_num}.{sub_num}' if ch_num else f'{sec_num}.{sub_num}'
                    out.append(f'<h4 class="math-subsec" id="{aid}"><span class="sec-num">{num}</span>{title_html}</h4>')
                else:
                    aid = f'sub-star-{ch_num}-{sec_num}-{len(out)}'
                    out.append(f'<h4 class="math-subsec" id="{aid}">{title_html}</h4>')

        elif m.group(2) is not None:  # \setcounter{chapter}{N}
            ch_num = int(m.group(2))
            sec_num = 0
            sub_num = 0
            env_num = 0
        elif m.group(3):  # \begin{env}
            env = m.group(3)
            # Optional [title] for theorem-like envs
            opt_title = None
            while pos < len(tex) and tex[pos] in ' \t':
                pos += 1
            if env in ENV_LABELS and pos < len(tex) and tex[pos] == '[':
                opt_title, pos = extract_bracketed(tex, pos)
            if env in ENV_LABELS:
                label, cls = ENV_LABELS[env]
                if env in UNNUMBERED_ENVS:
                    head_text = label
                    aid = ''
                else:
                    env_num += 1
                    if ch_num and sec_num:
                        num = f'{ch_num}.{sec_num}.{env_num}'
                        aid_key = f'env-{ch_num}-{sec_num}-{env_num}'
                    elif ch_num:
                        num = f'{ch_num}.{env_num}'
                        aid_key = f'env-{ch_num}-{env_num}'
                    elif sec_num:
                        num = f'{sec_num}.{env_num}'
                        aid_key = f'env-{sec_num}-{env_num}'
                    else:
                        num = f'{env_num}'
                        aid_key = f'env-0-{env_num}'
                    head_text = f'{label} {num}'
                    aid = f' id="{aid_key}"'
                    if env == 'problem':
                        toc_probs.append(('sec', aid_key, head_text))
                title_span = f'<span class="env-title">（{format_inline(opt_title.strip(), math_store, pdf_name)}）</span>' if opt_title else ''
                out.append(f'<div class="math-env {cls}"{aid}><div class="math-env-head">{head_text}{title_span}</div>')
            elif env in ('ProofX', 'proof', 'solution'):
                proof_head = '解' if env == 'solution' else '证明'
                if pos < len(tex) and tex[pos] == '[':
                    opt_proof, pos = extract_bracketed(tex, pos)
                    if opt_proof and opt_proof.strip():
                        proof_head = format_inline(opt_proof.strip(), math_store, pdf_name)
                out.append(f'<div class="math-proof"><span class="math-proof-head">{proof_head}</span>')
            elif env == 'enumerate':
                if list_stack and list_stack[-1]['in_item']:
                    pass
                out.append('<ol>')
                list_stack.append({'tag': 'ol', 'in_item': False})
            elif env == 'itemize':
                out.append('<ul>')
                list_stack.append({'tag': 'ul', 'in_item': False})
            elif env == 'center':
                out.append('<div class="math-center">')

        elif m.group(4):  # \end{env}
            env = m.group(3)
            if env in ENV_LABELS:
                out.append('</div>')
            elif env in ('ProofX', 'proof', 'solution'):
                out.append('<span class="qed">□</span></div>')
            elif env in ('enumerate', 'itemize'):
                if list_stack:
                    top = list_stack.pop()
                    if top['in_item']:
                        out.append('</li>')
                    out.append(f'</{top["tag"]}>')
            elif env == 'center':
                out.append('</div>')

        elif full.startswith(r'\item'):
            if list_stack:
                if list_stack[-1]['in_item']:
                    out.append('</li>')
                list_stack[-1]['in_item'] = True
            lm = re.match(r'\\item\s*\[([^\]]*)\]', full)
            if lm:
                out.append(f'<li><strong>{format_inline(lm.group(1), math_store, pdf_name)}</strong> ')
            else:
                out.append('<li>')

    # Close any unclosed lists defensively
    while list_stack:
        top = list_stack.pop()
        if top['in_item']:
            out.append('</li>')
        out.append(f'</{top["tag"]}>')

    if not toc and toc_probs:
        toc = toc_probs
    toc_items = ''
    if toc:
        toc_items = '\n'.join(
            f'<li class="toc-{k}"><a href="#{aid}">{t}</a></li>' for k, aid, t in toc
        )
    return toc_items, '\n'.join(out)

def main():
    tex_path, out_path, title, pdf_name, thought_text = sys.argv[1:6]
    with open(tex_path, 'r', encoding='utf-8') as f:
        tex = f.read()
    toc_items, body_html = convert_body(tex, pdf_name)
    sidebar_html = (
        f'<aside class="math-sidebar" aria-label="目录">\n<div class="math-sidebar-title">目录</div>\n<ul>\n{toc_items}\n</ul>\n</aside>'
        if toc_items else ''
    )
    mobile_toc_html = (
        f'<details class="math-toc math-toc-mobile">\n<summary>目录（点击展开）</summary>\n<ul>\n{toc_items}\n</ul>\n</details>'
        if toc_items else ''
    )
    has_sidebar = ' has-sidebar' if toc_items else ''
    thought_html = (
        f'      <section class="note-thought" aria-label="随想">\n        <p>{html.escape(thought_text)}</p>\n      </section>'
        if thought_text else
        '      <section class="note-thought" aria-label="随想"></section>'
    )
    page = f"""<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>{html.escape(title)} — KojikaLiao</title>
<meta name="description" content="{html.escape(title)}，KojikaLiao 的数学笔记。">
<link rel="stylesheet" href="../../style.css">
</head>
<body>

<header class="site-header">
  <div class="bar">
    <a class="brand" href="../../index.html#home">
      <img src="../../assets/haruhi.webp" alt="">
      <span><strong>KojikaLiao</strong><small>个人主页</small></span>
    </a>
    <nav class="site-nav">
      <a href="../../index.html#home" data-tab-link="home">Home</a>
      <a href="../../index.html#fiction">Fiction</a>
      <a href="../../index.html#notes" aria-current="page">Notes</a>
      <a href="../../index.html#miscellany">Miscellany</a>
      <a href="../../index.html#links">Links</a>
    </nav>
  </div>
</header>

<main class="reader math-article{has_sidebar}">
  <div class="math-layout">
    {sidebar_html}
    <div class="math-content">
      <a class="back-link" href="../../index.html#notes">← 返回 Notes</a>
      <div class="reader-head">
        <h1>{html.escape(title)}</h1>
        <a class="btn" href="{pdf_name}" download>下载 PDF</a>
      </div>

{thought_html}

      {mobile_toc_html}

      <article class="math-body">
{body_html}
      </article>

      <section class="comments" aria-label="留言"></section>
    </div>
  </div>
</main>
<script src="../../assets/comments.js" defer></script>
<script src="../../assets/math-render.js" defer></script>
<script src="../../assets/math-toc.js" defer></script>
<script src="../../assets/nav.js" defer></script>
<script src="../../assets/site.js" defer></script>
</body>
</html>
"""
    with open(out_path, 'w', encoding='utf-8') as f:
        f.write(page)
    print(f"Converted {tex_path} -> {out_path} ({len(page)} bytes)")

if __name__ == '__main__':
    main()
