const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const sandbox = {module:{},require:()=>({Plugin:class {}})};
vm.runInNewContext(fs.readFileSync('src/main.js','utf8'),sandbox);
test('pronounce English prompts only', () => {
  const plugin = new sandbox.module.exports();
  const question = {tagName:'P', textContent:'morning', querySelector:()=>null,classList:{contains:()=>false}};
  const card = {classList:question.classList,querySelector:s=>s==='.sr-context'?{textContent:'english'}:{firstElementChild:question}};
  assert.equal(plugin.getEnglishPrompt(card),question);
  question.textContent='утро';
  assert.equal(plugin.getEnglishPrompt(card),null);
});
