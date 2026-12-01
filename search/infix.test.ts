// Tests of searching for a part of a word (lib/search.ts). Run with: npm run test:search
import assert from "node:assert/strict"
import { test } from "node:test"

import { arrangePartOfWord, fuse, HIGHLIGHT_END, HIGHLIGHT_START, type Hit, infixFragment, joinedFragment, search, snippetAround } from "../lib/search.ts"

const marked = (word: string) => HIGHLIGHT_START + word + HIGHLIGHT_END
const hit = (id: string, extra: Partial<Hit> = {}): Hit => ({
  id, url: `https://example.org/${id}`, title: id, hierarchy: [], source: "docs", sourceName: "Docs", versionAge: 0,
  highlighted: { title: id, content: "" }, ...extra,
})

test("only a single word of five or more letters and digits is searched as part of words", () => {
  assert.equal(infixFragment(" EmployeeCredenti "), "EmployeeCredenti")
  assert.equal(infixFragment("fully"), "fully")
  assert.equal(infixFragment("OpenID4VP"), "OpenID4VP")
  assert.equal(infixFragment("Cliëntgegevens"), "Cliëntgegevens")
  assert.equal(infixFragment("did"), undefined)
  assert.equal(infixFragment("EmployeeCredential issuer"), undefined)
  // Typesense splits these, and would search for the short first part.
  for (const q of ["id-test", "id_test", "id/test", "access.token", "-did", "*"]) assert.equal(infixFragment(q), undefined, q)
})

test("two or three words of three or more letters and digits are also searched written together", () => {
  assert.equal(joinedFragment("Employee Credential"), "EmployeeCredential")
  assert.equal(joinedFragment(" Self Signed  Presentation "), "SelfSignedPresentation")
  assert.equal(joinedFragment("zorg aanbieder"), "zorgaanbieder")
  // A single word is searched as part of words itself (infixFragment).
  assert.equal(joinedFragment("EmployeeCredential"), undefined)
  // "de" would stick to anything; four words hardly ever occur written together.
  assert.equal(joinedFragment("van de"), undefined)
  assert.equal(joinedFragment("how to configure nuts"), undefined)
  assert.equal(joinedFragment("did:web example"), undefined)
})

test("the snippet highlights the whole word that contains the fragment", () => {
  assert.equal(snippetAround("Issue a NutsOrganizationCredential to the care organization.", "organizationcredenti"),
    `Issue a ${marked("NutsOrganizationCredential")} to the care organization.`)
})

test("punctuation around the word stays outside the highlight", () => {
  assert.equal(snippetAround(`"type": ["VerifiableCredential","NutsOrganizationCredential"],`, "organizationcredential"),
    `"type": ["VerifiableCredential","${marked("NutsOrganizationCredential")}"],`)
})

const words = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => `w${from + i}`).join(" ")

test("the snippet keeps twelve words on either side", () => {
  const text = `${words(1, 20)} NutsEmployeeCredential\n${words(21, 40)}`
  assert.equal(snippetAround(text, "employeecredential"), `${words(9, 20)} ${marked("NutsEmployeeCredential")} ${words(21, 32)}`)
})

test("a very long word before the match doesn't slow the snippet down", () => {
  const text = `${"x".repeat(50_000)} ${words(1, 20)} NutsEmployeeCredential end`
  const start = performance.now()
  assert.equal(snippetAround(text, "employeecredential"), `${words(9, 20)} ${marked("NutsEmployeeCredential")} end`)
  assert.ok(performance.now() - start < 1000)
})

test("punctuation that Typesense drops within a word may sit between the letters", () => {
  assert.equal(snippetAround("Using did:web for DIDs.", "didweb"), `Using ${marked("did:web")} for DIDs.`)
  const start = performance.now()
  assert.equal(snippetAround(`${"d:i:d:".repeat(20_000)} did:web`, "didweb").endsWith(marked("did:web")), true)
  assert.ok(performance.now() - start < 1000)
})

test("without the fragment in the text, the snippet is the start of the text", () => {
  assert.equal(snippetAround("The issuer of the credential.", "authorizationcredential"), "The issuer of the credential.")
})

test("results found only as part of a word go last: in the title first, then in a heading, then in the text", () => {
  const whole = hit("whole")
  const text = hit("text")
  const heading = hit("heading", { hierarchy: ["Registering a NutsAuthorizationCredential"] })
  // Typesense doesn't highlight a part of a word in a title of 100 bytes or more.
  const title = hit("title", { title: `${"Long title ".repeat(10)}NutsAuthorizationCredential` })
  const infixOnly = new Set([text, heading, title])
  const arranged = arrangePartOfWord([[text], [whole], [heading], [title]], h => infixOnly.has(h), "authorizationcredential")
  assert.deepEqual(arranged.map(group => group[0].id), ["whole", "title", "heading", "text"])
  assert.deepEqual(arranged.map(group => !!group[0].partial), [false, false, false, true])
})

test("letters that change when lowercased still match, and marks between letters don't slow matching down", () => {
  // Lowercasing İ gives i and a separate dot; the fragment keeps İ, which matches case-insensitively.
  const title = hit("title", { title: "Using Nutsİstanbul" })
  const arranged = arrangePartOfWord([[hit("text")], [title]], () => true, infixFragment("İstanbul")!)
  assert.deepEqual(arranged.map(group => [group[0].id, !!group[0].partial]), [["title", false], ["text", true]])
  const start = performance.now()
  snippetAround(`i${"\u0307".repeat(16_000)}x`, "ix")
  assert.ok(performance.now() - start < 1000)
})

test("a title with punctuation in the word counts as a title match", () => {
  const title = hit("title", { title: "Using did:web" })
  const arranged = arrangePartOfWord([[hit("text")], [title]], () => true, "didweb")
  assert.deepEqual(arranged.map(group => [group[0].id, !!group[0].partial]), [["title", false], ["text", true]])
})

test("a version found only as part of a word in its text is partial, also when another version has the whole word", () => {
  const newest = hit("newest", { versionAge: 0 })
  const older = hit("older", { versionAge: 1 })
  const arranged = arrangePartOfWord([[newest, older]], h => h === newest, "fully")
  assert.equal(arranged[0][0].partial, true)
  assert.equal(arranged[0][1].partial, undefined)
})

// Typesense's answer to the search page's request: the results and the counts per tab.
const answer = (hits: object[][]) => ({ results: [{ found: hits.length, grouped_hits: hits.map(group => ({ hits: group })) }, { found: hits.length }] })
const typesenseHit = (id: string, textMatch: number, extra: object = {}) => ({ document: { ...hit(id), highlighted: undefined, ...extra }, text_match: textMatch })

test("without a part of a word to search for, results that Typesense scores 100 stay, such as for *", async t => {
  const fetch = t.mock.method(globalThis, "fetch", async () => Response.json(answer([[typesenseHit("all", 100)]])))
  const result = await search("*", { hideOutdated: false }, 250)
  assert.deepEqual(result.groups.map(group => group[0].id), ["all"])
  assert.equal(fetch.mock.callCount(), 1)
})

test("with a part of a word, also the menu's suggestions get the most candidates, as the re-ordering needs them", async t => {
  const perPage: number[] = []
  t.mock.method(globalThis, "fetch", async (_url: string, init: RequestInit) => {
    perPage.push(JSON.parse(init.body as string).searches[0].per_page)
    return Response.json(answer([]))
  })
  await search("EmployeeCredenti", { hideOutdated: false }, 42)
  await search("did", { hideOutdated: false }, 42)
  assert.deepEqual(perPage, [250, 42])
})

test("the shown version of a result found only as part of a word gets a snippet from its text", async t => {
  const requests: { searches: { filter_by?: string }[] }[] = []
  const answers = [
    answer([
      [typesenseHit("newest", 100, { versionAge: 0 }), typesenseHit("older", 1_000_000, { versionAge: 1 })],
      [typesenseHit("other", 100)],
    ]),
    { results: [{ hits: [{ document: { id: "newest", content: "It ran successfully twice." } }, { document: { id: "other", content: "Done successfully." } }] }] },
  ]
  t.mock.method(globalThis, "fetch", async (_url: string, init: RequestInit) => {
    requests.push(JSON.parse(init.body as string))
    return Response.json(answers.shift())
  })
  const result = await search("fully", { hideOutdated: false }, 250)
  assert.equal(requests[1].searches[0].filter_by, "id:[`newest`,`other`]")
  assert.deepEqual(result.groups.map(group => group[0].highlighted.content), [`It ran ${marked("successfully")} twice.`, `Done ${marked("successfully")}.`])
})

test("a result in both lists goes first; results Typesense ties share the average rank of their block", () => {
  // c: third normal result and the only exact written-together one. x, y, z: tied, so all at rank (2 + 4) / 2 = 3.
  assert.deepEqual(fuse(["a", "b", "c"], [{ key: "c", tied: false }, { key: "x", tied: true }, { key: "y", tied: true }, { key: "z", tied: true }]),
    ["c", "a", "b", "x", "y", "z"])
  // The normal search weighs more: a result only written together doesn't pass the best normal one.
  assert.deepEqual(fuse(["a"], [{ key: "x", tied: true }]), ["a", "x"])
})

// Typesense's answer to a search with group keys, and to a search for counts per tab.
const group = (id: string, tab: string, textMatch = 1_000_000) => ({ group_key: [id], hits: [{ document: { ...hit(id), highlighted: undefined, tab }, text_match: textMatch }] })
const counted = (found: number, groups: object[], perTab: Record<string, number>) =>
  ({ found, grouped_hits: groups, facet_counts: [{ field_name: "tab", counts: Object.entries(perTab).map(([value, count]) => ({ value, count })) }] })

test("results with the words written together are combined with the others, get a snippet and count along", async t => {
  const requests: { searches: Record<string, unknown>[] }[] = []
  const answers = [
    { results: [
      { found: 2, grouped_hits: [group("plain", "wiki"), group("both", "wiki")] },
      counted(3, [group("plain", "wiki"), group("both", "wiki"), group("other-tab", "api")], { wiki: 2, api: 1 }),
      { found: 2, grouped_hits: [group("both", "wiki", 100), group("together", "wiki", 100)] },
      counted(4, [group("both", "wiki", 100), group("other-tab", "api", 100), group("together", "wiki", 100), group("together-api", "api", 100)], { wiki: 2, api: 2 }),
    ] },
    { results: [{ hits: [{ document: { id: "together", content: "Issue a NutsEmployeeCredential." } }] }] },
  ]
  t.mock.method(globalThis, "fetch", async (_url: string, init: RequestInit) => {
    requests.push(JSON.parse(init.body as string))
    return Response.json(answers.shift())
  })
  const result = await search("Employee Credential", { tab: "wiki", hideOutdated: false }, 250)
  const [main, counts, together, togetherCounts] = requests[0].searches
  assert.deepEqual([main.per_page, counts.include_fields, together.q, together.infix], [250, "group,tab", "EmployeeCredential", "always,always,always,always,always"])
  // The results in this tab are filtered by Typesense; the counts cover every tab.
  assert.deepEqual([together.filter_by, togetherCounts.filter_by, togetherCounts.facet_by], ["tab:=`wiki`", "", "tab"])
  assert.deepEqual(result.groups.map(group => group[0].id), ["both", "plain", "together"])
  assert.ok(result.groups.every(group => !group[0].partial))
  assert.equal(result.groups[2][0].highlighted.content, `Issue a ${marked("NutsEmployeeCredential")}.`)
  // Per tab: normal plus written together, minus those in both (both, other-tab).
  assert.deepEqual(result.tabCounts, { wiki: 3, api: 2 })
  assert.equal(result.total, 3)
})

test("with more normal results than Typesense returns at once, results found written together aren't counted twice", async t => {
  const answers = [
    { results: [
      { found: 251, grouped_hits: [group("a", "wiki")] },
      counted(251, [group("a", "wiki")], { wiki: 251 }),
      { found: 2, grouped_hits: [group("a", "wiki", 100), group("further", "wiki", 100)] },
      counted(2, [group("a", "wiki", 100), group("further", "wiki", 100)], { wiki: 2 }),
    ] },
    { results: [{ hits: [] }] },
  ]
  t.mock.method(globalThis, "fetch", async () => Response.json(answers.shift()))
  const result = await search("Employee Credential", { hideOutdated: false }, 250)
  // "further" may be the 251st normal result: it is listed, but the counts stay those of the normal search.
  assert.deepEqual(result.groups.map(group => group[0].id), ["a", "further"])
  assert.deepEqual(result.tabCounts, { wiki: 251 })
  assert.equal(result.total, 251)
})

test("the total of a tab is at least what its own searches find", async t => {
  // With a filter, Typesense can match words it leaves out without one, so the count per tab can be lower.
  const answers = [
    { results: [
      { found: 0, grouped_hits: [] },
      counted(2, [group("a", "wiki"), group("b", "wiki")], { wiki: 2 }),
      { found: 1, grouped_hits: [group("x", "api")] },
      counted(1, [group("a", "wiki", 100)], { wiki: 1 }),
    ] },
  ]
  t.mock.method(globalThis, "fetch", async () => Response.json(answers.shift()))
  const result = await search("zorg aanbieder", { tab: "api", hideOutdated: false }, 250)
  assert.deepEqual(result.groups.map(group => group[0].id), ["x"])
  assert.equal(result.total, 1)
})

test("with more normal results elsewhere, a tab's total still covers the results it lists", async t => {
  // 251 normal results in other tabs; in this tab none, and one found only written together.
  const answers = [
    { results: [
      { found: 0, grouped_hits: [] },
      counted(251, [group("a", "wiki")], { wiki: 251 }),
      { found: 1, grouped_hits: [group("x", "api", 100)] },
      counted(1, [group("x", "api", 100)], { api: 1 }),
    ] },
    { results: [{ hits: [] }] },
  ]
  t.mock.method(globalThis, "fetch", async () => Response.json(answers.shift()))
  const result = await search("Employee Credential", { tab: "api", hideOutdated: false }, 250)
  assert.deepEqual(result.groups.map(group => group[0].id), ["x"])
  assert.equal(result.total, 1)
})

test("the menu's suggestions don't search the words written together", async t => {
  const requests: { searches: Record<string, unknown>[] }[] = []
  t.mock.method(globalThis, "fetch", async (_url: string, init: RequestInit) => {
    requests.push(JSON.parse(init.body as string))
    return Response.json({ results: [{ found: 0, grouped_hits: [] }, { found: 0 }] })
  })
  await search("Employee Credential", { hideOutdated: false }, 42)
  assert.deepEqual(requests[0].searches.map(search => search.per_page), [42, 0])
})
