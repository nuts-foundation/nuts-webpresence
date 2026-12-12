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
// Two or three search words of at least this length each are also searched written together, as part of a word: so
// "Employee Credential" also finds NutsEmployeeCredential. Shorter words ("de", "in") would stick to anything, and
// longer queries hardly ever occur written together.
const JOINED_MIN_WORD_LENGTH = 3
const JOINED_MAX_WORDS = 3
// The normal search and the words written together are combined by reciprocal rank fusion, as Typesense does for hybrid
// search: each list adds weight / (FUSION_K + rank). Ranks, because the scores can't be compared (Typesense gives every
// result it found only by infix the same score). 60 is the usual constant; the weights are Typesense's defaults.
const FUSION_K = 60
const NORMAL_WEIGHT = 0.7
const JOINED_WEIGHT = 0.3
// The infix parameter that also searches a part of a word, in every queried field.
const INFIX_EVERY_FIELD = "always,always,always,always,always"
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
  // The tab the result is listed under, one of TABS.
  tab?: string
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

interface TypesenseGroup {
  group_key?: string[]
  hits: TypesenseHit[]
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

// The part of a word to search for: the search word, when it is a single word of only letters and digits, of
// INFIX_MIN_LENGTH or more. Typesense splits a word at other characters ("id-test"), and would then search for its
// first, short part. As typed: lowercasing can add a separate mark (İ becomes i and a dot), and the text is matched
// case-insensitively anyway (inText).
export function infixFragment(q: string): string | undefined {
  const word = q.trim()
  if (word.length < INFIX_MIN_LENGTH || !LETTERS_AND_DIGITS.test(word)) return undefined
  return word
}

// The search words written together, to search for as part of a word: for two or three words of only letters and
// digits, each of JOINED_MIN_WORD_LENGTH or more. As typed, like infixFragment.
export function joinedFragment(q: string): string | undefined {
  const words = q.trim().split(/\s+/)
  if (words.length < 2 || words.length > JOINED_MAX_WORDS) return undefined
  if (!words.every(word => word.length >= JOINED_MIN_WORD_LENGTH && LETTERS_AND_DIGITS.test(word))) return undefined
  return words.join("")
}

// A snippet around the first occurrence of `fragment` in `text`, like Typesense's: the whole word that contains it
// highlighted, with up to 12 words on either side. Without an occurrence (the match is in a heading), the start of the
// text.
export function snippetAround(text: string, fragment: string): string {
  const match = inText(fragment).exec(text)
  if (!match) return text.slice(0, wordsAfter(text, 0, 24)).replace(/\s+/g, " ").trim()
  let start = match.index
  let end = start + match[0].length
  while (start > 0 && /[\p{L}\p{N}_]/u.test(text[start - 1])) start--
  while (end < text.length && /[\p{L}\p{N}_]/u.test(text[end])) end++
  const before = text.slice(wordsBefore(text, start, 12), start)
  const after = text.slice(end, wordsAfter(text, end, 12))
  return (before + HIGHLIGHT_START + text.slice(start, end) + HIGHLIGHT_END + after).replace(/\s+/g, " ").trim()
}

// The fragment as it can occur in the text, in any case. Typesense drops punctuation within a word when indexing
// (did:web becomes didweb), so punctuation may sit between the letters; marks such as accents belong to their letter.
// The fragment only has letters and digits, so what sits between them never matches them too, which keeps this linear.
function inText(fragment: string): RegExp {
  return new RegExp([...fragment].map(char => char.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("[^\\p{L}\\p{M}\\p{N}\\s]*"), "iu")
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
// word as part of a longer word come last; for two or three words, the results with the words written together are
// combined with the others (fuse). Both get a snippet made here when Typesense has none.
export async function search(q: string, filters: Filters, limit: number, signal?: AbortSignal, version = ""): Promise<SearchResult> {
  const fragment = infixFragment(q)
  // Combining needs the full lists, so the words written together are only searched when the full candidate list is
  // asked for, as by the search page. The menu's suggestions ask for far fewer (candidatesFor in lib/ranking.ts) and
  // skip it: it would make every suggestion several times slower and larger.
  const joined = limit >= INFIX_CANDIDATES ? joinedFragment(q) : undefined
  const base = {
    collection,
    q,
    query_by: "title,path,terms,hierarchy,content",
    query_by_weights: "8,6,6,3,1",
    // Also a part of a word, in every queried field. Results that match whole words keep their order and score.
    ...(fragment ? { infix: INFIX_EVERY_FIELD } : {}),
    // Without these, results that match equally well are in the order of the index.
    sort_by: `_text_match:desc,${version ? `_eval(version:=${quote(version)}):desc,` : ""}versionAge:asc`,
    // A section or operation in several versions is one result; all its versions are returned.
    group_by: "group",
    group_limit: 5,
  }
  const shown = {
    exclude_fields: "content,terms",
    highlight_fields: "title,content",
    highlight_start_tag: HIGHLIGHT_START,
    highlight_end_tag: HIGHLIGHT_END,
    highlight_affix_num_tokens: 12,
    // Only the current highlight format; the old one doubles the response.
    enable_highlight_v1: false,
  }
  const searches = [
    { ...base, ...shown, filter_by: filterFor(filters, true), per_page: fragment || joined ? Math.max(limit, INFIX_CANDIDATES) : limit },
    // The counts per tab. With words written together, also which results there are, to tell the two searches apart.
    { ...base, filter_by: filterFor(filters, false), facet_by: "tab", ...(joined ? { per_page: INFIX_CANDIDATES, include_fields: "group,tab" } : { per_page: 0 }) },
    // The words written together, as part of a word: the results in this tab, and the counts per tab.
    ...(joined ? [
      { ...base, ...shown, q: joined, infix: INFIX_EVERY_FIELD, filter_by: filterFor(filters, true), per_page: INFIX_CANDIDATES },
      { ...base, q: joined, infix: INFIX_EVERY_FIELD, filter_by: filterFor(filters, false), facet_by: "tab", per_page: INFIX_CANDIDATES, include_fields: "group,tab" },
    ] : []),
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
      grouped_hits?: TypesenseGroup[]
      facet_counts?: { field_name: string, counts: { value: string, count: number }[] }[]
    }[]
  }
  const failed = results.find(r => r.error)
  if (failed) throw new Error(`zoeken mislukt (${failed.error})`)
  const [main, counts, together, togetherCounts] = results
  // The versions found only by infix. Other searches can score 100 as well (such as "*"), so only when infix is on.
  const infixOnly = new Set<Hit>()
  const mainResults = keyed(main.grouped_hits, fragment ? infixOnly : undefined)
  const groups = mainResults.map(result => result.group)
  const tabCounts = perTab(counts)
  if (fragment) {
    const isInfixOnly = (hit: Hit) => infixOnly.has(hit)
    const arranged = arrangePartOfWord(groups, isInfixOnly, fragment)
    await addSnippets(arranged, isInfixOnly, version, fragment, signal)
    return { groups: arranged, total: main.found, tabCounts }
  }
  if (joined && together && togetherCounts) {
    // Results found only with the words written together count along: their count per tab, minus those in both.
    // Typesense returns at most INFIX_CANDIDATES results per search, so that is exact up to that many. When the normal
    // search has more, results found written together can't be told apart from normal ones further down, so they aren't
    // counted; when only the written-together search has more, results in both beyond its first ones count twice.
    const allNormal = counts.found <= INFIX_CANDIDATES
    if (allNormal) {
      const normalKeys = new Set(counts.grouped_hits?.map(group => group.group_key?.[0]))
      for (const [tab, count] of Object.entries(perTab(togetherCounts))) tabCounts[tab] = (tabCounts[tab] ?? 0) + count
      for (const group of togetherCounts.grouped_hits ?? []) {
        const tab = group.hits[0]?.document.tab
        if (tab && normalKeys.has(group.group_key?.[0])) tabCounts[tab]--
      }
    }
    // Those in this tab: first the ones found with the whole written-together word, then those Typesense ties (found
    // only by infix), by where they have it.
    const togetherInfixOnly = new Set<Hit>()
    const inTab = keyed(together.grouped_hits, togetherInfixOnly)
    const tied = (result: { group: Group }) => result.group.every(hit => togetherInfixOnly.has(hit))
    const togetherResults = [...inTab.filter(result => !tied(result)), ...byPlace(inTab.filter(tied), joined, result => result.group)]
    const order = fuse(mainResults.map(result => result.key), togetherResults.map(result => ({ key: result.key, tied: tied(result) })))
    // A result in both keeps the version of the normal search, with its snippet.
    const byKey = new Map([...togetherResults, ...mainResults].map(result => [result.key, result.group]))
    const mainKeys = new Set(mainResults.map(result => result.key))
    const extra = togetherResults.filter(result => !mainKeys.has(result.key))
    const extraHits = new Set(extra.flatMap(result => result.group))
    const fused = order.map(key => byKey.get(key)!)
    await addSnippets(fused, hit => extraHits.has(hit), version, joined, signal)
    // The total of this tab: with all its normal results known, those plus the extra ones; otherwise at least what is
    // listed. And at least the counts per tab, which can be lower: with a filter, Typesense can match words that it leaves
    // out without one (it only considers a few similar words, max_candidates).
    const listed = main.found <= INFIX_CANDIDATES ? main.found + extra.length : Math.max(main.found, fused.length)
    const inView = filters.tab ? tabCounts[filters.tab] ?? 0 : Object.values(tabCounts).reduce((sum, count) => sum + count, 0)
    return { groups: fused, total: allNormal ? Math.max(inView, listed) : listed, tabCounts }
  }
  return { groups, total: main.found, tabCounts }
}

// The number of results per tab of a search with facet_by tab.
function perTab(result: { facet_counts?: { field_name: string, counts: { value: string, count: number }[] }[] }): Record<string, number> {
  return Object.fromEntries(result.facet_counts?.find(facet => facet.field_name === "tab")?.counts.map(c => [c.value, c.count]) ?? [])
}

// The results with their group, as found. Only links to https pages, so even a tampered index can't put a javascript:
// link on this site.
function keyed(groups: TypesenseGroup[] = [], infixOnly?: Set<Hit>): { key: string, group: Group }[] {
  return groups.map(group => ({
    key: group.group_key?.[0] ?? "",
    group: group.hits.filter(({ document }) => isHttps(document.url)).map(({ document, highlight, text_match }) => {
      const hit: Hit = {
        ...document,
        versions: document.versions?.filter(v => isHttps(v.url)),
        highlighted: { title: highlight?.title?.snippet ?? document.title, content: highlight?.content?.snippet ?? "" },
      }
      if (text_match === INFIX_ONLY_SCORE) infixOnly?.add(hit)
      return hit
    }),
  })).filter(result => result.group.length)
}

// The normal results and those with the words written together in one order, by reciprocal rank fusion (keys of their
// groups, best first). Typesense ties the results it found only by infix: they share the average rank of their block.
export function fuse(normal: string[], together: { key: string, tied: boolean }[]): string[] {
  const exact = together.filter(result => !result.tied).length
  const tiedRank = (exact + 1 + together.length) / 2
  const score = new Map<string, number>()
  normal.forEach((key, i) => score.set(key, NORMAL_WEIGHT / (FUSION_K + i + 1)))
  together.forEach((result, i) => score.set(result.key, (score.get(result.key) ?? 0) + JOINED_WEIGHT / (FUSION_K + (result.tied ? tiedRank : i + 1))))
  return [...score.keys()].map((key, index) => ({ key, index }))
    .sort((a, b) => score.get(b.key)! - score.get(a.key)! || a.index - b.index)
    .map(({ key }) => key)
}

// Where a version has the fragment: in its title (0), in a heading (1), or only in its text (2).
function place(hit: Hit, fragment: string): number {
  const pattern = inText(fragment)
  return pattern.test(hit.title) ? 0 : hit.hierarchy.some(heading => pattern.test(heading)) ? 1 : 2
}

// Results ordered by where they have the fragment (title, heading, text), and otherwise as they were.
function byPlace<T>(items: T[], fragment: string, groupOf: (item: T) => Group): T[] {
  return items.map((item, index) => ({ item, index, place: place(groupOf(item)[0], fragment) }))
    .sort((a, b) => a.place - b.place || a.index - b.index)
    .map(({ item }) => item)
}

// Typesense ties the versions it found only by infix, after all others. One with the fragment in its title or a heading
// counts like a whole-word match; one that only has it in its text is `partial`, and comes after all whole-word matches
// (see lib/ranking.ts). Results found only by infix go last, by where they have the fragment.
export function arrangePartOfWord(groups: Group[], infixOnly: (hit: Hit) => boolean, fragment: string): Group[] {
  for (const hit of groups.flat()) if (infixOnly(hit) && place(hit, fragment) === 2) hit.partial = true
  return [...groups.filter(group => !group.every(infixOnly)), ...byPlace(groups.filter(group => group.every(infixOnly)), fragment, group => group)]
}

// Fetches the text of the shown version of the first results that are `found` this way but have no snippet, and makes
// their snippet. When that fails, they are shown without one.
async function addSnippets(groups: Group[], found: (hit: Hit) => boolean, version: string, fragment: string, signal?: AbortSignal) {
  const missing = groups
    .map(group => group.find(hit => hit.id === representative(group, version).id)!)
    .filter(hit => found(hit) && !hit.highlighted.content)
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
