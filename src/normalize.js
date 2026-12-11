export function normalize(value) {
  return value.toLocaleLowerCase('de').normalize('NFD').replace(/\p{M}/gu, '').replaceAll('ß', 'ss').trim().replace(/\s+/g, ' ');
}
