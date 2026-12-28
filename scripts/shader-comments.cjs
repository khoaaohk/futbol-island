// Client webpack loader for a short list of files in next.config.mjs. The JS minifier
// leaves comments inside shader strings. Empty their lines to preserve line numbers.
// beanCostumes.patchCostumeShader, waterSurface.comicOcean and seaSurfText.seaSurfOcean splice at these comments.
const markers = ['// Derivatives outside the region branches', '// Dive shoals: no tint of their own', '// Depth: pale'];
module.exports = src => src.replace(/^[ \t]*\/\/[^`\r\n]*$/gm, line =>
  line.includes('${') || markers.some(marker => line.includes(marker)) ? line : '');
