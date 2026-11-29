import type { LabelData } from './label-studio'

export type IngredientStatementRun = { text: string; bold: boolean }

const smallGroup =
  /^(?:contains\s+)?(?:less than\s+)?2\s*%\s*(?:or\s+less\s*)?(?:of\b\s*:?|:)\s*/i

export function supplierIngredientEntries(source: string) {
  const text = source.replace(/^\s*ingredients\s*:\s*/i, '')
  const entries: string[] = []
  let depth = 0
  let start = 0
  for (let index = 0; index <= text.length; index++) {
    const char = text[index]
    if (char === '(') depth++
    if (char === ')') depth = Math.max(0, depth - 1)
    const groupAfterPeriod =
      char === '.' && smallGroup.test(text.slice(index + 1).trimStart())
    if (
      index !== text.length &&
      (depth || (char !== ',' && char !== ';' && !groupAfterPeriod))
    )
      continue
    const entry = text.slice(start, index).trim()
    if (smallGroup.test(entry)) {
      entries.push(text.slice(start).trim())
      break
    }
    if (entry) entries.push(entry)
    start = index + 1
  }
  return entries
}

export function expandIngredientStatement(
  parts: (LabelData['ingredientParts'][number] & { expand: boolean })[],
  sortByWeight: boolean,
) {
  const ordered = sortByWeight
    ? [...parts].sort((left, right) => (right.weight ?? 0) - (left.weight ?? 0))
    : parts
  type Entry = { name: string; notes: string[] }
  const seen = new Map<string, Entry>()
  const result: { prefix: string; entries: Entry[] }[] = []
  function register(text: string, group: Entry[]) {
    const split = text.indexOf('(')
    const name = (split < 0 ? text : text.slice(0, split)).trim()
    const key = name.replace(/\.$/, '').replace(/\s+/g, ' ').toLowerCase()
    if (!key) return
    const previous = seen.get(key)
    const note = split < 0 ? '' : text.slice(split)
    if (previous) {
      if (note && !previous.notes.includes(note)) previous.notes.push(note)
    } else {
      const item = { name, notes: note ? [note] : [] }
      seen.set(key, item)
      group.push(item)
    }
  }
  for (const part of ordered) {
    const entries = part.expand
      ? supplierIngredientEntries(part.subingredients)
      : [part.name + (part.subingredients ? ` (${part.subingredients})` : '')]
    for (const entry of entries) {
      const prefix = entry.match(smallGroup)?.[0] || ''
      const group: Entry[] = []
      for (const ingredient of prefix
        ? supplierIngredientEntries(entry.slice(prefix.length))
        : [entry])
        register(ingredient, group)
      if (group.length) result.push({ prefix, entries: group })
    }
  }
  return result
    .map(({ prefix, entries }, index) => {
      const separator = !index
        ? ''
        : prefix || result[index - 1].prefix
          ? '; '
          : ', '
      return (
        separator +
        prefix +
        entries.map(({ name, notes }) => [name, ...notes].join(' ')).join(', ')
      )
    })
    .join('')
}

/** Keep the source text intact; parentheses of every depth always stay regular. */
function nameRuns(text: string): IngredientStatementRun[] {
  const runs: IngredientStatementRun[] = []
  let depth = 0
  for (const char of text) {
    if (char === '(') depth++
    const bold = depth === 0 && char !== ')'
    if (runs.at(-1)?.bold === bold) runs[runs.length - 1].text += char
    else runs.push({ text: char, bold })
    if (char === ')') depth = Math.max(0, depth - 1)
  }
  return runs
}

export function ingredientStatementRuns(
  data: LabelData,
): IngredientStatementRun[] {
  const text = data.values['recipe.ingredients'] || ''
  const structured: IngredientStatementRun[] = [
    { text: 'Ingredients: ', bold: false },
  ]
  for (const [index, part] of data.ingredientParts.entries()) {
    if (index) structured.push({ text: ', ', bold: false })
    structured.push(...nameRuns(part.name))
    if (part.subingredients)
      structured.push({ text: ` (${part.subingredients})`, bold: false })
  }
  if (
    data.ingredientParts.length &&
    structured.map((run) => run.text).join('') === text
  )
    return structured

  // Older print snapshots may only contain text. Only commas OUTSIDE all
  // parentheses delimit main ingredients; never split nested subingredients.
  const prefix = text.match(/^Ingredients:\s*/i)?.[0] || ''
  const runs: IngredientStatementRun[] = prefix
    ? [{ text: prefix, bold: false }]
    : []
  let depth = 0,
    start = prefix.length
  for (let i = start; i <= text.length; i++) {
    if (text[i] === '(') depth++
    if (text[i] === ')') depth = Math.max(0, depth - 1)
    if (i === text.length || (text[i] === ',' && depth === 0)) {
      const segment = text.slice(start, i)
      const name = segment.trim()
      const leading = segment.slice(0, segment.indexOf(name))
      const trailing = segment.slice(leading.length + name.length)
      if (leading) runs.push({ text: leading, bold: false })
      runs.push(...nameRuns(name))
      if (trailing) runs.push({ text: trailing, bold: false })
      if (i < text.length) runs.push({ text: ',', bold: false })
      start = i + 1
    }
  }
  return runs
}
