"use strict";
const api=require("../js/aisc-e3-e4-compression-strength.js");
const result=api.selfTest();
if(!result.passed)throw new Error(result.detail);
console.log("AISC E3/E4 compression tests passed:",result.checks);
