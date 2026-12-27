const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const sandbox = {module:{},require:()=>({Plugin:class {}})};
vm.runInNewContext(fs.readFileSync('dist/main.js','utf8'),sandbox);
test('pronounce English prompts only', () => {
  const plugin = new sandbox.module.exports();
  const question = {tagName:'P', textContent:'morning', querySelector:()=>null,classList:{contains:()=>false}};
  const card = {classList:question.classList,querySelector:s=>s==='.sr-context'?{textContent:'english'}:{firstElementChild:question}};
  assert.equal(plugin.getEnglishPrompt(card),question);
  question.textContent='утро';
  assert.equal(plugin.getEnglishPrompt(card),null);
});
test('full paths disambiguate equal basenames and allow several sources', () => {
  const plugin = new sandbox.module.exports();
  plugin.paths.notes = 'Study/Words.md\nOther/Travel.md';
  const p = {tagName:'P', textContent:'morning', querySelector:()=>null,classList:{contains:()=>false}};
  const card = {classList:p.classList,querySelector:s=>s==='.sr-context'?{textContent:'Words > Unit'}:{firstElementChild:p}};
  for (const [path,allowed] of [['Study/Words.md',true],['Other/Travel.md',true],['Other/Words.md',false]]) {
    plugin.sources.set(p,path);
    assert.equal(plugin.getEnglishPrompt(card),allowed?p:null);
  }
  plugin.sources.delete(p);
  plugin.app={vault:{getMarkdownFiles:()=>['Study','Other'].map(dir=>({basename:'Words',path:dir+'/Words.md'}))}};
  assert.equal(plugin.getEnglishPrompt(card),null);
});
