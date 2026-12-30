// Names written in Cyrillic or Greek, spelled in Latin letters, and any text brought down
// to a-z for the search and the addresses.
const CYRILLIC = {
  а: 'a', б: 'b', в: 'v', г: 'g', д: 'd', е: 'e', ё: 'e', ж: 'zh', з: 'z', и: 'i', й: 'y', к: 'k', л: 'l', м: 'm', н: 'n',
  о: 'o', п: 'p', р: 'r', с: 's', т: 't', у: 'u', ф: 'f', х: 'kh', ц: 'ts', ч: 'ch', ш: 'sh', щ: 'shch', ъ: '', ы: 'y', ь: '',
  э: 'e', ю: 'yu', я: 'ya', і: 'i', ї: 'i', є: 'ye', ґ: 'g', ў: 'u', ј: 'j', љ: 'lj', њ: 'nj', ћ: 'ć', ђ: 'đ', џ: 'dž', ѓ: 'gj', ќ: 'kj', ѕ: 'dz',
}
const GREEK = {
  α: 'a', β: 'v', γ: 'g', δ: 'd', ε: 'e', ζ: 'z', η: 'i', θ: 'th', ι: 'i', κ: 'k', λ: 'l', μ: 'm', ν: 'n', ξ: 'x', ο: 'o', π: 'p',
  ρ: 'r', σ: 's', ς: 's', τ: 't', υ: 'y', φ: 'f', χ: 'ch', ψ: 'ps', ω: 'o',
}
const SOUTH_SLAVIC = { ж: 'ž', ц: 'c', ч: 'č', ш: 'š', х: 'h' }
const BY_COUNTRY = {
  UA: { г: 'h', и: 'y' }, BY: { г: 'h' }, BG: { щ: 'sht', ъ: 'a', х: 'h' },
  RS: SOUTH_SLAVIC, MK: SOUTH_SLAVIC, BA: SOUTH_SLAVIC, ME: SOUTH_SLAVIC, XK: SOUTH_SLAVIC,
}
const bare = (letter) => letter.normalize('NFD').replace(/\p{M}/gu, '')

export function latin(text, country) {
  const letters = { ...CYRILLIC, ...GREEK, ...BY_COUNTRY[country] }
  return text.normalize('NFC').replace(/ου/g, 'ou').replace(/ού/g, 'ou').replace(/[\p{Script=Cyrillic}\p{Script=Greek}]/gu, (letter) => {
    const small = letter.toLowerCase()
    const spelled = letters[small] ?? letters[bare(small)] ?? letter
    return letter === small ? spelled : spelled.charAt(0).toUpperCase() + spelled.slice(1)
  })
}

const SPECIAL = { ł: 'l', ø: 'o', ß: 'ss', æ: 'ae', œ: 'oe', đ: 'd', ð: 'd', þ: 'th', ı: 'i', ə: 'e' }
export const fold = (text) =>
  bare(latin(text)).toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/[łøßæœđðþıə]/g, (letter) => SPECIAL[letter])
