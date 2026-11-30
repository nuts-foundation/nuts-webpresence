// Tests of searching for a part of a word (lib/search.ts). Run with: npm run test:search
import assert from "node:assert/strict"
import { test } from "node:test"

import { arrangePartOfWord, HIGHLIGHT_END, HIGHLIGHT_START, type Hit, infixFragment, search, snippetAround } from "../lib/search.ts"

const marked = (word: string) => HIGHLIGHT_START + word + HIGHLIGHT_END
const hit = (id: string, extra: Partial<Hit> = {}): Hit => ({
  id, url: `https://example.org/${id}`, title: id, hierarchy: [], source: "docs", sourceName: "Docs", versionAge: 0,
  highlighted: { title: id, content: "" }, ...extra,
})

test("only a single word of five or more letters and digits is searched as part of words", () => {
  assert.equal(infixFragment(" EmployeeCredenti "), "employeecredenti")
  assert.equal(infixFragment("fully"), "fully")
  assert.equal(infixFragment("OpenID4VP"), "openid4vp")
  assert.equal(infixFragment("Cliëntgegevens"), "cliëntgegevens")
  assert.equal(infixFragment("did"), undefined)
  assert.equal(infixFragment("EmployeeCredential issuer"), undefined)
  // Typesense splits these, and would search for the short first part.
  for (const q of ["id-test", "id_test", "id/test", "access.token", "-did", "*"]) assert.equal(infixFragment(q), undefined, q)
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
