// Client for the documentation search (Typesense), used by pages/zoeken.tsx and the search field in the menu. The
// browser queries Typesense directly with a key that can only search the documentation collection.

// The production search. The key is public by design: it can only search this collection, and it ends up in the
// browser anyway. To use another Typesense for development, set both in .env.local.
const host = process.env.NEXT_PUBLIC_TYPESENSE_URL || "https://search.nuts.nl"
const searchKey = process.env.NEXT_PUBLIC_TYPESENSE_SEARCH_KEY || "227267f512711afa988319ce8e379024"
const collection = "nuts-docs"
// A single search word of at least this length also finds words that contain it, such as NutsEmployeeCredential for
// "EmployeeCredential" (infix search, enabled for the queried fields in the indexer's schema in infra-admin). Typesense
// only uses the first word for this, and short fragments such as "id" occur in far too many words.
const INFIX_MIN_LENGTH = 5
// Only letters and digits, in any script. Not \w: that is ASCII only (no "ë"), and includes "_", where Typesense splits
// words.
const LETTERS_AND_DIGITS = /^[\p{L}\p{N}]+$/u
// Typesense gives every result it found only by infix this score, below all other results.
const INFIX_ONLY_SCORE = 100
// Results found only by infix are re-ordered here, which the smaller number of candidates of the menu's suggestions
// doesn't allow for (candidatesFor in lib/ranking.ts). So with infix, always the most groups Typesense returns at once.
const INFIX_CANDIDATES = 250
// Typesense doesn't make a snippet for a part of a word in long text, so this many such results get one made here:
// enough for the first two pages of the search page.
const SNIPPET_LIMIT = 40

// Highlight markers that cannot occur in indexed text, so results can be rendered without innerHTML.
export const HIGHLIGHT_START = "\u0001"
export const HIGHLIGHT_END = "\u0002"

export const TABS = [
  { id: "api", label: "API" },
  { id: "documentatie", label: "Documentatie" },
  { id: "specificatie", label: "Specificaties" },
  { id: "toepassing", label: "Toepassingen" },
  { id: "website", label: "Website" },
  { id: "wiki", label: "Wiki" },
]

export interface Filters {
  // One of TABS, or undefined for all.
  tab?: string
  language?: string
  hideOutdated: boolean
}

export interface Version {
  version: string
  url: string
}

export interface Hit {
  id: string
  url: string
  title: string
  hierarchy: string[]
  source: string
  sourceName: string
  category?: string
  audience?: string[]
  language?: string
  version?: string
  status?: string
  // 0 for the newest version of a source, and for sources without versions.
  versionAge: number
  versions?: Version[]
  method?: string
  path?: string
  apiName?: string
  // With highlight markers; content is a snippet around the match, empty when the match is elsewhere.
  highlighted: { title: string, content: string }
  // Contains the search word only as part of a longer word in its text, such as "successfully" for "fully".
  partial?: boolean
}

// One result: the same section or API operation in one or more versions, best text match first.
export type Group = Hit[]

export interface SearchResult {
  // In text-match order, best first.
  groups: Group[]
  total: number
  // Number of results per tab, ignoring the selected tab.
  tabCounts: Record<string, number>
}

interface TypesenseHit {
  document: Omit<Hit, "highlighted">
  highlight?: Record<string, { snippet?: string }>
  text_match?: number
}

// The version of a result that is shown: the chosen version when the result has it, otherwise the newest. The text
// comes from a version that matched the search; the link and version label also cover versions that didn't match,
// because `versions` lists all of them, newest first.
export function representative(group: Group, version: string): Hit {
  const hit = group.find(h => version && h.version === version)
    ?? group.reduce((newest, h) => h.versionAge < newest.versionAge ? h : newest)
  const target = hit.versions?.find(v => version && v.version === version) ?? hit.versions?.[0]
  return target ? { ...hit, version: target.version, url: target.url } : hit
}

// The part of a word to search for, in lowercase: the search word, when it is a single word of only letters and digits,
// of INFIX_MIN_LENGTH or more. Typesense splits a word at other characters ("id-test"), and would then search for its
// first, short part.
export function infixFragment(q: string): string | undefined {
  const word = q.trim()
  if (word.length < INFIX_MIN_LENGTH || !LETTERS_AND_DIGITS.test(word)) return undefined
  return word.toLowerCase()
}

// A snippet around the first occurrence of `fragment` in `text`, like Typesense's: the whole word that contains it
// highlighted, with up to 12 words on either side. Without an occurrence (the match is in a heading), the start of the
// text.
export function snippetAround(text: string, fragment: string): string {
  const match = new RegExp(fragment.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "iu").exec(text)
  if (!match) return text.slice(0, wordsAfter(text, 0, 24)).replace(/\s+/g, " ").trim()
  let start = match.index
  let end = start + match[0].length
  while (start > 0 && /[\p{L}\p{N}_]/u.test(text[start - 1])) start--
  while (end < text.length && /[\p{L}\p{N}_]/u.test(text[end])) end++
  const before = text.slice(wordsBefore(text, start, 12), start)
  const after = text.slice(end, wordsAfter(text, end, 12))
  return (before + HIGHLIGHT_START + text.slice(start, end) + HIGHLIGHT_END + after).replace(/\s+/g, " ").trim()
}

// Where the `count` words before position `end` start; what is attached to `end` (such as `["`) counts as part of it.
// A scan rather than a regular expression anchored at the end, which takes quadratic time on a long word.
function wordsBefore(text: string, end: number, count: number): number {
  let i = end
  while (i > 0 && !/\s/.test(text[i - 1])) i--
  for (let n = 0; n < count && i > 0; n++) {
    while (i > 0 && /\s/.test(text[i - 1])) i--
    while (i > 0 && !/\s/.test(text[i - 1])) i--
  }
  return i
}

// Where the `count` words after position `start` end; what is attached to `start` counts as part of it.
function wordsAfter(text: string, start: number, count: number): number {
  let i = start
  while (i < text.length && !/\s/.test(text[i])) i++
  for (let n = 0; n < count && i < text.length; n++) {
    while (i < text.length && /\s/.test(text[i])) i++
    while (i < text.length && !/\s/.test(text[i])) i++
  }
  return i
}

function quote(value: string): string {
  return "`" + value.replaceAll("`", "") + "`"
}

function filterFor(filters: Filters, withTab: boolean): string {
  const parts: string[] = []
  if (withTab && filters.tab) parts.push(`tab:=${quote(filters.tab)}`)
  if (filters.language) parts.push(`language:=${quote(filters.language)}`)
  if (filters.hideOutdated) parts.push("status:!=archief")
  return parts.join(" && ")
}

// Fetches up to `limit` results in text-match order (the page re-orders them), plus the counts per tab. Among results
// that match equally well, `version` goes first, otherwise the newest version. Results that only contain the search
// word as part of a longer word come last, with a snippet made here.
export async function search(q: string, filters: Filters, limit: number, signal?: AbortSignal, version = ""): Promise<SearchResult> {
  const fragment = infixFragment(q)
  const base = {
    collection,
    q,
    query_by: "title,path,terms,hierarchy,content",
    query_by_weights: "8,6,6,3,1",
    // Also a part of a word, in every queried field. Results that match whole words keep their order and score.
    ...(fragment ? { infix: "always,always,always,always,always" } : {}),
    // Without these, results that match equally well are in the order of the index.
    sort_by: `_text_match:desc,${version ? `_eval(version:=${quote(version)}):desc,` : ""}versionAge:asc`,
    // A section or operation in several versions is one result; all its versions are returned.
    group_by: "group",
    group_limit: 5,
  }
  const searches = [
    {
      ...base,
      filter_by: filterFor(filters, true),
      per_page: fragment ? Math.max(limit, INFIX_CANDIDATES) : limit,
      exclude_fields: "content,terms",
      highlight_fields: "title,content",
      highlight_start_tag: HIGHLIGHT_START,
      highlight_end_tag: HIGHLIGHT_END,
      highlight_affix_num_tokens: 12,
      // Only the current highlight format; the old one doubles the response.
      enable_highlight_v1: false,
    },
    { ...base, filter_by: filterFor(filters, false), facet_by: "tab", per_page: 0 },
  ]
  const response = await fetch(`${host}/multi_search`, {
    method: "POST",
    headers: { "X-TYPESENSE-API-KEY": searchKey, "Content-Type": "application/json" },
    body: JSON.stringify({ searches }),
    signal,
  })
  if (!response.ok) throw new Error(`zoeken mislukt (HTTP ${response.status})`)
  const { results } = await response.json() as {
    results: {
      error?: string
      found: number
      grouped_hits?: { hits: TypesenseHit[] }[]
      facet_counts?: { field_name: string, counts: { value: string, count: number }[] }[]
    }[]
  }
  const failed = results.find(r => r.error)
  if (failed) throw new Error(`zoeken mislukt (${failed.error})`)
  const [main, counts] = results
  // The versions found only by infix. Other searches can score 100 as well (such as "*"), so only when infix is on.
  const infixOnly = new Set<Hit>()
  // Only links to https pages, so even a tampered index can't put a javascript: link on this site.
  const groups = (main.grouped_hits ?? []).map(group => group.hits.filter(({ document }) => isHttps(document.url)).map(({ document, highlight, text_match }) => {
    const hit: Hit = {
      ...document,
      versions: document.versions?.filter(v => isHttps(v.url)),
      highlighted: { title: highlight?.title?.snippet ?? document.title, content: highlight?.content?.snippet ?? "" },
    }
    if (fragment && text_match === INFIX_ONLY_SCORE) infixOnly.add(hit)
    return hit
  })).filter(group => group.length)
  const tabCounts = Object.fromEntries(counts.facet_counts?.find(f => f.field_name === "tab")?.counts.map(c => [c.value, c.count]) ?? [])
  if (!fragment) return { groups, total: main.found, tabCounts }
  const isInfixOnly = (hit: Hit) => infixOnly.has(hit)
  const arranged = arrangePartOfWord(groups, isInfixOnly, fragment)
  await addSnippets(arranged, isInfixOnly, version, fragment, signal)
  return { groups: arranged, total: main.found, tabCounts }
}

// Typesense ties the versions it found only by infix, after all others. One with the fragment in its title or a heading
// counts like a whole-word match; one that only has it in its text is `partial`, and comes after all whole-word matches
// (see lib/ranking.ts). Results found only by infix go last: those with the fragment in their title first, then in a
// heading, then in their text.
export function arrangePartOfWord(groups: Group[], infixOnly: (hit: Hit) => boolean, fragment: string): Group[] {
  const place = (hit: Hit) => hit.title.toLowerCase().includes(fragment) ? 0
    : hit.hierarchy.some(heading => heading.toLowerCase().includes(fragment)) ? 1 : 2
  for (const hit of groups.flat()) if (infixOnly(hit) && place(hit) === 2) hit.partial = true
  const partOfWord = groups.filter(group => group.every(infixOnly))
    .map((group, index) => ({ group, index, place: place(group[0]) }))
    .sort((a, b) => a.place - b.place || a.index - b.index)
    .map(({ group }) => group)
  return [...groups.filter(group => !group.every(infixOnly)), ...partOfWord]
}

// Fetches the text of the shown version of the first results found only by infix, and makes their snippet. When that
// fails, they are shown without one.
async function addSnippets(groups: Group[], infixOnly: (hit: Hit) => boolean, version: string, fragment: string, signal?: AbortSignal) {
  const missing = groups
    .map(group => group.find(hit => hit.id === representative(group, version).id)!)
    .filter(hit => infixOnly(hit) && !hit.highlighted.content)
    .slice(0, SNIPPET_LIMIT)
  if (!missing.length) return
  try {
    const response = await fetch(`${host}/multi_search`, {
      method: "POST",
      headers: { "X-TYPESENSE-API-KEY": searchKey, "Content-Type": "application/json" },
      body: JSON.stringify({ searches: [{
        collection,
        q: "*",
        filter_by: `id:[${missing.map(hit => quote(hit.id)).join(",")}]`,
        include_fields: "id,content",
        per_page: missing.length,
      }] }),
      signal,
    })
    if (!response.ok) return
    const { results } = await response.json() as { results: { hits?: { document: { id: string, content?: string } }[] }[] }
    const texts = new Map(results[0]?.hits?.map(({ document }) => [document.id, document.content ?? ""]) ?? [])
    for (const hit of missing) {
      const text = texts.get(hit.id)
      if (text) hit.highlighted = { ...hit.highlighted, content: snippetAround(text, fragment) }
    }
  } catch (error) {
    if (signal?.aborted) throw error
  }
}

function isHttps(url: string): boolean {
  try {
    return new URL(url).protocol === "https:"
  } catch {
    return false
  }
}
