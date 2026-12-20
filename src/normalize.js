export function normalize(value) {
  return value.toLocaleLowerCase('de').normalize('NFD').replace(/\p{M}/gu, '').replaceAll('ß', 'ss').trim().replace(/\s+/g, ' ');
}

// Keep the stored sort key intact. In searches a hyphen also starts a word.
export function searchName(value) {
  return normalize(value.replace(/[-‐‑]/g, ' '));
}

export function nameFilter(query) {
  const term = searchName(query);
  const words = term.split(' ');
  return name => {
    const text = ' ' + searchName(name);
    // Keep substring searches in the two full lists as well as word prefixes.
    return text.includes(term) || words.every(word => text.includes(' ' + word));
  };
}
