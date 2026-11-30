export function buildAtsFinderInput(domain) {
  return {
    companies: [domain],
    onlyIfHiring: false,
    maxItems: 1,
  };
}
