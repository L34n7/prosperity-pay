import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import vm from "node:vm";
import ts from "typescript";

const source=readFileSync(new URL("../src/lib/accounting/row-highlight.ts",import.meta.url),"utf8");
const script=ts.transpileModule(source,{compilerOptions:{
  module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,
}}).outputText;
const module={exports:{}};
vm.runInNewContext(script,{module,exports:module.exports,Set});
const {toggleHighlightedAccount}=module.exports;

test("clique marca em azul e o segundo clique desmarca a mesma linha",()=>{
  const start=new Set();
  const chosen=toggleHighlightedAccount(start,"conta-1");
  assert.equal(chosen.has("conta-1"),true);
  assert.equal(start.size,0,"Seleção não altera o Set anterior");
  const unmarked=toggleHighlightedAccount(chosen,"conta-1");
  assert.equal(unmarked.has("conta-1"),false);
});
test("vários registros ficam selecionados independentemente do filtro ou da aba",()=>{
  const first=toggleHighlightedAccount(new Set(),"conta-novembro");
  const second=toggleHighlightedAccount(first,"conta-dezembro");
  assert.equal(second.size,2);
  assert.equal(second.has("conta-novembro"),true);
  assert.equal(second.has("conta-dezembro"),true);
  assert.equal(toggleHighlightedAccount(second,"conta-novembro").has("conta-dezembro"),true);
});
