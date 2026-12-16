const assert=require("node:assert/strict");
require("../js/member-demand-envelope.js");
const run=globalThis.SAHROUDMemberDemandEnvelope.computeMemberDemandEnvelope;
const result=run([
 {id:"ستون-1",force_diagram_local:[{x_mm:0,N_N:-10,V_N:2,M_Nmm:3},{x_mm:100,N_N:-30,V_N:-4,M_Nmm:8}]},
 {id:"رفتر 1",force_diagram_local:[{x_mm:0,N_N:12,V_N:9,M_Nmm:-20},{x_mm:200,N_N:15,V_N:11,M_Nmm:40}]}
]);
assert.equal(result.status,"demand_only");
assert.equal(result.approval,false);
assert.deepEqual(result.leaders.N[0],{memberId:"ستون-1",value:-30,abs:30,x_mm:100});
assert.deepEqual(result.leaders.V[0],{memberId:"رفتر 1",value:11,abs:11,x_mm:200});
assert.deepEqual(result.leaders.M[0],{memberId:"رفتر 1",value:40,abs:40,x_mm:200});
assert.throws(()=>run([{id:"bad",force_diagram_local:[]}]),/خالی/);
assert.throws(()=>run([{id:"bad",force_diagram_local:[{x_mm:0,N_N:1,V_N:NaN,M_Nmm:1}]}]),/نامعتبر/);
assert.throws(()=>run([{id:"",force_diagram_local:[]}]),/شناسه/);
console.log("member demand governing-envelope tests passed");
