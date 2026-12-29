/* Planche de tous les dessins : node tests/sheet.js > planche.html */
const A = require('../assets/www/art.js'), C = require('../assets/www/catalog.js');
let h = '<meta charset=utf-8><style>body{margin:0;padding:22px;width:760px;background:#161310;color:#f3eadb;font:14px system-ui,sans-serif}h2{font-size:17px;margin:20px 0 10px}h2:first-child{margin-top:0}div{display:grid;grid-template-columns:repeat(7,1fr);gap:14px 8px}span{text-align:center;line-height:1.25}svg{display:block;width:72px;height:72px;margin:0 auto 5px}.led{fill:#ff5a36}</style>';
C.families.forEach((f) => {
  h += '<h2>' + f.label + '</h2><div>';
  if (f.id === "amp") C.search("", f).forEach((x) => { h += "<span>" + A.svg(x.name) + x.label + "</span>"; });
  else if (f.id === "reverb") [[0, 'Room'], [.2, 'Chamber'], [.3, 'Hall'], [.6, 'Plate']].forEach(([t, l]) => { h += '<span>' + A.svg('bias.reverb', [0, 0, 0, 0, 0, 0, t]) + l + '</span>'; });
  else Object.keys(f.effects).forEach((n) => { h += '<span>' + A.svg(n) + f.effects[n][0] + '</span>'; });
  h += '</div>';
});
console.log(h);
