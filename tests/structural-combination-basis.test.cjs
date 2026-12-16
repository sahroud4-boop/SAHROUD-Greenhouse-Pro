"use strict";
const assert=require("node:assert/strict");
const {validateCombinationBasis}=require("../js/structural-combination-basis.js");
const valid={reference:"Project design standard",edition:"2026 edition",clause:"Table 2.3",date:"2026-12-16",url:"https://example.org/standard.pdf",method:"LRFD"};
let r=validateCombinationBasis(valid);assert.equal(r.ok,true);assert.equal(r.approval,false);assert.equal(r.status,"review");
for(const [key,value] of [["reference",""],["edition",""],["clause",""],["date","2026-02-30"],["url","javascript:alert(1)"],["method",""]]){r=validateCombinationBasis({...valid,[key]:value});assert.equal(r.ok,false,key+" must be required/validated");}
assert.equal(validateCombinationBasis({...valid,date:"2024-02-29"}).ok,true);
assert.equal(validateCombinationBasis({...valid,date:"2025-02-29"}).ok,false);
console.log("Structural load combination basis tests passed.");
