"use strict";
const assert=require("node:assert/strict");
const {analyzeFrameTruss3D}=require("../js/mixed-frame-truss-3d-solver.js");
const L=3000,E=200000,G=76923,A=6000,Iy=8e8,Iz=8e8,J=1.6e9,P=1000;
const model={nodes:[{x:0,y:0,z:0},{x:L,y:0,z:0}],elements:[{id:"CANTILEVER",type:"frame3d",i:0,j:1,A,E,G,Iy,Iz,J}],restraints:[{node:0,dofs:[true,true,true,true,true,true]}],loads:[{node:1,fz:-P}]};
const out=analyzeFrameTruss3D(model);
assert.equal(out.modelType,"mixed-frame-truss-3d");
assert.equal(out.members.length,1);
assert.equal(out.members[0].type,"frame3d");
assert.equal(out.equilibrium.passed,true);
assert.ok(Math.abs(out.equilibrium.support.fz-P)<1e-6);
const uz=out.displacements.find(x=>x.node===1&&x.dof==="uz_mm").value;
const expected=P*L**3/(3*E*Iy);
assert.ok(Math.abs(Math.abs(uz)-expected)/expected<1e-8);
assert.ok(out.checks.sixDofsPerFrameNode&&out.checks.frameBendingAndTorsionIncluded);
assert.equal(out.checks.designApproval,false);
const mixed=analyzeFrameTruss3D({...model,nodes:[...model.nodes,{x:L,y:1000,z:0}],elements:[...model.elements,{id:"TIE",type:"truss3d",i:1,j:2,A:1000,E}],restraints:[...model.restraints,{node:2,dofs:[true,false,true,false,false,false]}],loads:[{node:1,fz:-P}]});
assert.equal(mixed.members.length,2);
assert.equal(mixed.members[1].behavior,"axial-only");
assert.throws(()=>analyzeFrameTruss3D({...model,elements:[{...model.elements[0],J:0}]}),/G، Iy، Iz و J/);
assert.throws(()=>analyzeFrameTruss3D({...model,elements:[{...model.elements[0],i:0,j:0}]}),/اتصال عضو/);

function verticalCantilever(force){
 const length=3000,load=1000;
 const model={nodes:[{x:0,y:0,z:0},{x:0,y:0,z:length}],elements:[{id:"VERTICAL_COLUMN_GLOBAL_Y",type:"frame3d",i:0,j:1,A:6000,E:200000,G:76923,Iy:4e8,Iz:1.2e9,J:1.6e9}],restraints:[{node:0,dofs:[true,true,true,true,true,true]}],loads:[{node:1,...force}]};
 return {out:analyzeFrameTruss3D(model),length,load};
}
// A vertical member's local longitudinal axis is global Z. With the solver's
// documented fallback orientation, global Y bending maps to local-z displacement
// and bends about local-y (Iy); global X bends about local-z (Iz).
const verticalY=verticalCantilever({fy:-1000});
assert.equal(verticalY.out.equilibrium.passed,true);
assert.ok(Math.abs(verticalY.out.equilibrium.support.fy-1000)<1e-6);
const verticalYDeflection=verticalY.out.displacements.find(x=>x.node===1&&x.dof==="uy_mm").value;
const expectedVerticalY=verticalY.load*verticalY.length**3/(3*200000*4e8);
assert.ok(Math.abs(Math.abs(verticalYDeflection)-expectedVerticalY)/expectedVerticalY<1e-8);
const verticalX=verticalCantilever({fx:-1000});
assert.equal(verticalX.out.equilibrium.passed,true);
assert.ok(Math.abs(verticalX.out.equilibrium.support.fx-1000)<1e-6);
const verticalXDeflection=verticalX.out.displacements.find(x=>x.node===1&&x.dof==="ux_mm").value;
const expectedVerticalX=verticalX.load*verticalX.length**3/(3*200000*1.2e9);
assert.ok(Math.abs(Math.abs(verticalXDeflection)-expectedVerticalX)/expectedVerticalX<1e-8);
// Axial response of the same vertical column is independent of bending axes.
const verticalAxial=verticalCantilever({fz:-1000});
const axialDeflection=verticalAxial.out.displacements.find(x=>x.node===1&&x.dof==="uz_mm").value;
const expectedAxial=verticalAxial.load*verticalAxial.length/(200000*6000);
assert.ok(Math.abs(Math.abs(axialDeflection)-expectedAxial)/expectedAxial<1e-8);
assert.equal(verticalAxial.out.equilibrium.passed,true);

// Uniform local-y member load on a fixed-free 3D beam: compare tip deflection,
// support shear/moment and equilibrium with closed-form cantilever equations.
const udlLength=3000,udl=-1,udlIz=1.2e9;
const udlModel={
 nodes:[{x:0,y:0,z:0},{x:udlLength,y:0,z:0}],
 elements:[{id:"UDL_BEAM",type:"frame3d",i:0,j:1,A:6000,E:200000,G:76923,Iy:4e8,Iz:udlIz,J:1.6e9}],
 restraints:[{node:0,dofs:[true,true,true,true,true,true]}],
 loads:[],
 memberLoads:[{elementId:"UDL_BEAM",qy:udl}]
};
const udlOut=analyzeFrameTruss3D(udlModel);
const udlTip=udlOut.displacements.find(x=>x.node===1&&x.dof==="uy_mm").value;
const udlExpected=udl*udlLength**4/(8*200000*udlIz);
assert.ok(Math.abs(udlTip-udlExpected)/Math.abs(udlExpected)<1e-8);
assert.ok(Math.abs(udlOut.equilibrium.support.fy+udl*udlLength)<1e-6);
assert.ok(Math.abs(udlOut.equilibrium.support.mz+udl*udlLength**2/2)<1e-5);
assert.equal(udlOut.equilibrium.passed,true);
assert.equal(udlOut.members[0].memberLoad.qy_N_per_mm,udl);
const udlEnd=udlOut.members[0].localEndForces;
// For this axis-aligned cantilever, the local end actions must recover the
// global support shear/moment at the fixed end and vanish at the free end.
assert.ok(Math.abs(udlEnd.Vy1_N-udlOut.equilibrium.support.fy)<1e-6);
assert.ok(Math.abs(udlEnd.Mz1_Nmm-udlOut.equilibrium.support.mz)<1e-5);
assert.ok(Math.abs(udlEnd.Vy2_N)<1e-7&&Math.abs(udlEnd.Mz2_Nmm)<1e-5,
 "free-end shear and bending moment must vanish for the cantilever UDL case");

assert.throws(()=>analyzeFrameTruss3D({...udlModel,memberLoads:[{elementId:"MISSING",qy:udl}]}),/عضو frame3d موجود/);
assert.throws(()=>analyzeFrameTruss3D({...udlModel,memberLoads:[{elementId:"UDL_BEAM",qy:udl},{elementId:"UDL_BEAM",qy:udl}]}),/فقط یک بردار بار گسترده/);

// Orthogonal bending plane: local-z UDL must use Iy and recover My reactions.
const qz=-0.75;
const udlZ=analyzeFrameTruss3D({...udlModel,memberLoads:[{elementId:"UDL_BEAM",qz}]});
const uzTip=udlZ.displacements.find(x=>x.node===1&&x.dof==="uz_mm").value;
const uzExpected=qz*udlLength**4/(8*200000*4e8);
assert.ok(Math.abs(uzTip-uzExpected)/Math.abs(uzExpected)<1e-8);
assert.ok(Math.abs(udlZ.equilibrium.support.fz+qz*udlLength)<1e-6);
assert.ok(Math.abs(udlZ.equilibrium.support.my-qz*udlLength**2/2)<1e-5);
assert.equal(udlZ.equilibrium.passed,true);

// Axial UDL is converted to equal half-span end forces.
const qx=0.5;
const udlX=analyzeFrameTruss3D({...udlModel,memberLoads:[{elementId:"UDL_BEAM",qx}]});
const uxTip=udlX.displacements.find(x=>x.node===1&&x.dof==="ux_mm").value;
const uxExpected=qx*udlLength**2/(2*200000*6000);
assert.ok(Math.abs(uxTip-uxExpected)/Math.abs(uxExpected)<1e-8);
assert.ok(Math.abs(udlX.equilibrium.support.fx+qx*udlLength)<1e-6);
assert.equal(udlX.equilibrium.passed,true);

// Inclined cantilever with an explicit orientation vector. Check local
// transverse deflection and the global support resultant after transformation.
const inclinedNodes=[{x:0,y:0,z:0},{x:2000,y:2000,z:1000}];
const inclinedLength=Math.hypot(2000,2000,1000);
const dot3=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross3=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const unit3=a=>{const m=Math.hypot(...a);return a.map(v=>v/m)};
const ex=unit3([2000,2000,1000]),hint=[0,0,1];
const ez=unit3(hint.map((v,i)=>v-dot3(hint,ex)*ex[i]));
const ey=unit3(cross3(ez,ex));
const inclinedQ=-0.8;
const inclined=analyzeFrameTruss3D({
 nodes:inclinedNodes,
 elements:[{id:"INCLINED",type:"frame3d",i:0,j:1,A:6000,E:200000,G:76923,Iy:4e8,Iz:1.2e9,J:1.6e9,orientation:{localY:{x:0,y:0,z:1}}}],
 restraints:[{node:0,dofs:[true,true,true,true,true,true]}],
 loads:[],
 memberLoads:[{elementId:"INCLINED",qy:inclinedQ}]
});
const tip=[ "ux_mm","uy_mm","uz_mm" ].map(d=>inclined.displacements.find(x=>x.node===1&&x.dof===d).value);
const localTipY=dot3(tip,ey);
const inclinedExpected=inclinedQ*inclinedLength**4/(8*200000*1.2e9);
assert.ok(Math.abs(localTipY-inclinedExpected)/Math.abs(inclinedExpected)<1e-8);
assert.ok(Math.abs(inclined.equilibrium.support.fx+inclinedQ*inclinedLength*ey[0])<1e-6);
assert.ok(Math.abs(inclined.equilibrium.support.fy+inclinedQ*inclinedLength*ey[1])<1e-6);
assert.ok(Math.abs(inclined.equilibrium.support.fz+inclinedQ*inclinedLength*ey[2])<1e-6);
assert.equal(inclined.equilibrium.passed,true);
// Complete the inclined-member orientation check for local-z bending and
// local-axial loading, not only local-y bending.
const inclinedQz=-0.65;
const inclinedZ=analyzeFrameTruss3D({
 nodes:inclinedNodes,
 elements:[{id:"INCLINED_QZ",type:"frame3d",i:0,j:1,A:6000,E:200000,G:76923,Iy:4e8,Iz:1.2e9,J:1.6e9,orientation:{localY:{x:0,y:0,z:1}}}],
 restraints:[{node:0,dofs:[true,true,true,true,true,true]}],
 loads:[],
 memberLoads:[{elementId:"INCLINED_QZ",qz:inclinedQz}]
});
const tipZ=["ux_mm","uy_mm","uz_mm"].map(d=>inclinedZ.displacements.find(x=>x.node===1&&x.dof===d).value);
const localTipZ=dot3(tipZ,ez);
const inclinedZExpected=inclinedQz*inclinedLength**4/(8*200000*4e8);
assert.ok(Math.abs(localTipZ-inclinedZExpected)/Math.abs(inclinedZExpected)<1e-8);
assert.ok(Math.abs(inclinedZ.equilibrium.support.fx+inclinedQz*inclinedLength*ez[0])<1e-6);
assert.ok(Math.abs(inclinedZ.equilibrium.support.fy+inclinedQz*inclinedLength*ez[1])<1e-6);
assert.ok(Math.abs(inclinedZ.equilibrium.support.fz+inclinedQz*inclinedLength*ez[2])<1e-6);
assert.equal(inclinedZ.equilibrium.passed,true);

// Prefer the explicit localZ orientation hint while retaining legacy localY.
const preferredLocalZ=analyzeFrameTruss3D({
 nodes:inclinedNodes,
 elements:[{id:"INCLINED_LOCAL_Z",type:"frame3d",i:0,j:1,A:6000,E:200000,G:76923,Iy:4e8,Iz:1.2e9,J:1.6e9,orientation:{localZ:{x:0,y:0,z:1}}}],
 restraints:[{node:0,dofs:[true,true,true,true,true,true]}],
 loads:[],
 memberLoads:[{elementId:"INCLINED_LOCAL_Z",qy:inclinedQ}]
});
const legacyLocalY=analyzeFrameTruss3D({
 nodes:inclinedNodes,
 elements:[{id:"INCLINED_LEGACY_LOCAL_Y",type:"frame3d",i:0,j:1,A:6000,E:200000,G:76923,Iy:4e8,Iz:1.2e9,J:1.6e9,orientation:{localY:{x:0,y:0,z:1}}}],
 restraints:[{node:0,dofs:[true,true,true,true,true,true]}],
 loads:[],
 memberLoads:[{elementId:"INCLINED_LEGACY_LOCAL_Y",qy:inclinedQ}]
});
for(const dof of ["ux_mm","uy_mm","uz_mm","rx_rad","ry_rad","rz_rad"]){
 const a=preferredLocalZ.displacements.find(x=>x.node===1&&x.dof===dof).value;
 const b=legacyLocalY.displacements.find(x=>x.node===1&&x.dof===dof).value;
 assert.ok(Math.abs(a-b)<1e-10,"localZ/legacy localY mismatch for "+dof);
}
assert.equal(preferredLocalZ.equilibrium.passed,true);
assert.equal(legacyLocalY.equilibrium.passed,true);

const inclinedQx=0.4;
const inclinedAxial=analyzeFrameTruss3D({
 nodes:inclinedNodes,
 elements:[{id:"INCLINED_QX",type:"frame3d",i:0,j:1,A:6000,E:200000,G:76923,Iy:4e8,Iz:1.2e9,J:1.6e9,orientation:{localY:{x:0,y:0,z:1}}}],
 restraints:[{node:0,dofs:[true,true,true,true,true,true]}],
 loads:[],
 memberLoads:[{elementId:"INCLINED_QX",qx:inclinedQx}]
});
const tipAxial=["ux_mm","uy_mm","uz_mm"].map(d=>inclinedAxial.displacements.find(x=>x.node===1&&x.dof===d).value);
const localTipAxial=dot3(tipAxial,ex);
const inclinedAxialExpected=inclinedQx*inclinedLength**2/(2*200000*6000);
assert.ok(Math.abs(localTipAxial-inclinedAxialExpected)/Math.abs(inclinedAxialExpected)<1e-8);
assert.ok(Math.abs(inclinedAxial.equilibrium.support.fx+inclinedQx*inclinedLength*ex[0])<1e-6);
assert.ok(Math.abs(inclinedAxial.equilibrium.support.fy+inclinedQx*inclinedLength*ex[1])<1e-6);
assert.ok(Math.abs(inclinedAxial.equilibrium.support.fz+inclinedQx*inclinedLength*ex[2])<1e-6);
assert.equal(inclinedAxial.equilibrium.passed,true);


// A released end shared with a continuous second span must transfer shear
// while releasing the bending moment about the member's local-y axis.
const hingeModel={
 nodes:[{x:0,y:0,z:0},{x:3000,y:0,z:0},{x:6000,y:0,z:0}],
 elements:[
  {id:"HINGED_SPAN",type:"frame3d",i:0,j:1,A:6000,E:200000,G:76923,Iy:4e8,Iz:1.2e9,J:1.6e9,releases:{j:{ry:true}}},
  {id:"CONTINUOUS_SPAN",type:"frame3d",i:1,j:2,A:6000,E:200000,G:76923,Iy:4e8,Iz:1.2e9,J:1.6e9}
 ],
 restraints:[{node:0,dofs:[true,true,true,true,true,true]},{node:2,dofs:[false,false,true,false,true,false]}],
 loads:[{node:1,fz:-1000,my:1000}]
};
const hingeOut=analyzeFrameTruss3D(hingeModel);
assert.equal(hingeOut.equilibrium.passed,true);
assert.equal(hingeOut.checks.endReleasesSupported,true);
const hingeMember=hingeOut.members.find(m=>m.id==="HINGED_SPAN");
const continuousMember=hingeOut.members.find(m=>m.id==="CONTINUOUS_SPAN");
assert.ok(Math.abs(hingeMember.localEndForces.My2_Nmm)<1e-5,"released local-y end moment must be zero");
assert.ok(Math.abs(hingeMember.localEndForces.Vz2_N)>1,"released end must still transfer shear");
assert.ok(Math.abs(continuousMember.localEndForces.My1_Nmm)>1,"the continuous span must retain its joint bending action");

// Inclined continuous spans: verify a local-axis end release is not confused
// with a global rotational DOF when the member axis is oblique in 3D.
const obliqueNodes=[{x:0,y:0,z:0},{x:2000,y:2000,z:1000},{x:4000,y:4000,z:2000}];
const obliqueHint={localY:{x:0,y:0,z:1}};
const obliqueModel={
 nodes:obliqueNodes,
 elements:[
  {id:"OBLIQUE_HINGED",type:"frame3d",i:0,j:1,A:6000,E:200000,G:76923,Iy:4e8,Iz:1.2e9,J:1.6e9,orientation:obliqueHint,releases:{j:{ry:true}}},
  {id:"OBLIQUE_CONTINUOUS",type:"frame3d",i:1,j:2,A:6000,E:200000,G:76923,Iy:4e8,Iz:1.2e9,J:1.6e9,orientation:obliqueHint}
 ],
 restraints:[{node:0,dofs:[true,true,true,true,true,true]},{node:2,dofs:[true,true,true,true,true,true]}],
 loads:[{node:1,fz:-1000,mx:-707.1067811865476,my:707.1067811865476}]
};
const obliqueOut=analyzeFrameTruss3D(obliqueModel);
assert.equal(obliqueOut.equilibrium.passed,true);
const obliqueHinge=obliqueOut.members.find(m=>m.id==="OBLIQUE_HINGED");
const obliqueContinuous=obliqueOut.members.find(m=>m.id==="OBLIQUE_CONTINUOUS");
assert.ok(Math.abs(obliqueHinge.localEndForces.My2_Nmm)<1e-4,"oblique released local-y moment must be zero");
assert.ok(Math.hypot(obliqueHinge.localEndForces.Vy2_N,obliqueHinge.localEndForces.Vz2_N)>1,"oblique hinge must transfer transverse shear");
assert.ok(Math.hypot(obliqueContinuous.localEndForces.My1_Nmm,obliqueContinuous.localEndForces.Mz1_Nmm)>1,"continuous oblique span must retain joint bending action");
// A uniformly distributed local-z load on a member with a released j-end
// local-y rotation must retain shear transfer and recover zero end moment.
const releasedUdl=analyzeFrameTruss3D({
 nodes:[{x:0,y:0,z:0},{x:3000,y:0,z:0},{x:6000,y:0,z:0}],
 elements:[
  {id:"RELEASED_UDL",type:"frame3d",i:0,j:1,A:6000,E:200000,G:76923,Iy:4e8,Iz:1.2e9,J:1.6e9,releases:{j:{ry:true}}},
  {id:"UDL_CONTINUOUS_SPAN",type:"frame3d",i:1,j:2,A:6000,E:200000,G:76923,Iy:4e8,Iz:1.2e9,J:1.6e9}
 ],
 restraints:[{node:0,dofs:[true,true,true,true,true,true]},{node:2,dofs:[false,false,true,false,true,false]}],
 loads:[],
 memberLoads:[{elementId:"RELEASED_UDL",qz:-0.5}]
});
assert.equal(releasedUdl.equilibrium.passed,true);
assert.ok(Math.abs(releasedUdl.equilibrium.support.fz-1500)<1e-6);
const releasedUdlMember=releasedUdl.members[0];
assert.ok(Math.abs(releasedUdlMember.localEndForces.My2_Nmm)<1e-5,"distributed-load released end moment must be zero");
assert.ok(Math.abs(releasedUdlMember.localEndForces.Vz2_N)>1,"distributed load must still transfer end shear");
console.log("3D frame-truss solver regression tests passed, including vertical-column axes, three local UDL directions, inclined-member transformations, and integrated end releases and released-end UDL.");



// Arbitrary rigid rotation covariance of a 3D cantilever frame. Rotate the
// geometry, load vector and local-axis hint together; the displacement vector
// must rotate identically. This is a linear-elastic coordinate-objectivity
// regression, not a corotational large-displacement claim.
const rotateAxis=[1/Math.sqrt(14),2/Math.sqrt(14),3/Math.sqrt(14)],rotateAngle=0.83,rc=Math.cos(rotateAngle),rs=Math.sin(rotateAngle);
function rotate3(v){
 const d=rotateAxis.reduce((s,x,i)=>s+x*v[i],0);
 const cr=[rotateAxis[1]*v[2]-rotateAxis[2]*v[1],rotateAxis[2]*v[0]-rotateAxis[0]*v[2],rotateAxis[0]*v[1]-rotateAxis[1]*v[0]];
 return v.map((x,i)=>rc*x+rs*cr[i]+(1-rc)*d*rotateAxis[i]);
}
function rotatedCantilever(rotation){
 const p0=[0,0,0],p1=[3000,0,0],load=[0,-700,-1100],hint=[0,0,1];
 const point=p=>{const q=rotation?rotate3(p):p;return {x:q[0],y:q[1],z:q[2]};};
 const force=rotation?rotate3(load):load,axisHint=rotation?rotate3(hint):hint;
 const result=analyzeFrameTruss3D({
  nodes:[point(p0),point(p1)],
  elements:[{id:"ROTATION_COVARIANCE",type:"frame3d",i:0,j:1,A:6000,E:200000,G:76923,Iy:4e8,Iz:1.2e9,J:1.6e9,orientation:{localZ:{x:axisHint[0],y:axisHint[1],z:axisHint[2]}}}],
  restraints:[{node:0,dofs:[true,true,true,true,true,true]}],
  loads:[{node:1,fx:force[0],fy:force[1],fz:force[2]}]
 });
 const tip=result.displacements.filter(d=>d.node===1&&["ux_mm","uy_mm","uz_mm"].includes(d.dof));
 return {result,displacement:["ux_mm","uy_mm","uz_mm"].map(dof=>tip.find(x=>x.dof===dof).value)};
}
const covarianceBase=rotatedCantilever(false),covarianceRotated=rotatedCantilever(true);
assert.equal(covarianceBase.result.equilibrium.passed,true);
assert.equal(covarianceRotated.result.equilibrium.passed,true);
const expectedRotatedDisplacement=rotate3(covarianceBase.displacement);
for(let i=0;i<3;i++)assert.ok(Math.abs(covarianceRotated.displacement[i]-expectedRotatedDisplacement[i])<1e-8*Math.max(1,Math.abs(expectedRotatedDisplacement[i])),"3D frame response must be covariant under arbitrary rigid rotation of geometry, load and local-axis hint");
console.log("3D frame arbitrary-axis coordinate covariance regression passed.");


// Independent cantilever benchmarks for both bending planes and torsion.
// With local x along the member and local z hint +global Z, local y is +global Y.
function solveLocalCantilever(load){
 return analyzeFrameTruss3D({
  nodes:[{x:0,y:0,z:0},{x:3000,y:0,z:0}],
  elements:[{id:"LOCAL_AXIS_BENCHMARK",type:"frame3d",i:0,j:1,A:6000,E:200000,G:76923,Iy:4e8,Iz:1.2e9,J:1.6e9,orientation:{localZ:{x:0,y:0,z:1}}}],
  restraints:[{node:0,dofs:[true,true,true,true,true,true]}],
  loads:[{node:1,...load}]
 });
}
function tipDof(result,dof){return result.displacements.find(d=>d.node===1&&d.dof===dof).value;}
const Lbench=3000,Ebench=200000,Gbench=76923,Iybench=4e8,Izbench=1.2e9,Jbench=1.6e9;
const bendLocalY=solveLocalCantilever({fy:1000});
const expectedLocalY=1000*Lbench**3/(3*Ebench*Izbench);
assert.ok(Math.abs(tipDof(bendLocalY,"uy_mm")-expectedLocalY)<1e-9*Math.max(1,expectedLocalY),"local-Y cantilever bending must match the Euler-Bernoulli Iz benchmark");
assert.ok(Math.abs(tipDof(bendLocalY,"uz_mm"))<1e-10,"local-Y bending must not create orthogonal tip translation");
const bendLocalZ=solveLocalCantilever({fz:1000});
const expectedLocalZ=1000*Lbench**3/(3*Ebench*Iybench);
assert.ok(Math.abs(tipDof(bendLocalZ,"uz_mm")-expectedLocalZ)<1e-9*Math.max(1,expectedLocalZ),"local-Z cantilever bending must match the Euler-Bernoulli Iy benchmark");
assert.ok(Math.abs(tipDof(bendLocalZ,"uy_mm"))<1e-10,"local-Z bending must not create orthogonal tip translation");
const torsionLocal=solveLocalCantilever({mx:2e6});
const expectedTorsion=2e6*Lbench/(Gbench*Jbench);
assert.ok(Math.abs(tipDof(torsionLocal,"rx_rad")-expectedTorsion)<1e-9*Math.max(1,expectedTorsion),"cantilever torsion must match the Saint-Venant GJ benchmark");
assert.ok(Math.abs(tipDof(torsionLocal,"ry_rad"))<1e-10&&Math.abs(tipDof(torsionLocal,"rz_rad"))<1e-10,"pure torsion must not create orthogonal tip rotations");
for(const result of [bendLocalY,bendLocalZ,torsionLocal])assert.equal(result.equilibrium.passed,true);
console.log("3D frame independent local-axis bending and torsion benchmarks passed.");


// Coordinate covariance for applied nodal moments, including torsion and
// both bending components. Rotate the geometry, section orientation and
// moment vector together; all six tip DOFs must transform as vectors.
function rotatedMomentCantilever(rotation){
 const p0=[0,0,0],p1=[3000,0,0],moment=[2e6,1.2e6,-0.8e6],hint=[0,0,1];
 const point=p=>{const q=rotation?rotate3(p):p;return {x:q[0],y:q[1],z:q[2]};};
 const appliedMoment=rotation?rotate3(moment):moment,axisHint=rotation?rotate3(hint):hint;
 const result=analyzeFrameTruss3D({
  nodes:[point(p0),point(p1)],
  elements:[{id:"ROTATED_MOMENT_COVARIANCE",type:"frame3d",i:0,j:1,A:6000,E:200000,G:76923,Iy:4e8,Iz:1.2e9,J:1.6e9,orientation:{localZ:{x:axisHint[0],y:axisHint[1],z:axisHint[2]}}}],
  restraints:[{node:0,dofs:[true,true,true,true,true,true]}],
  loads:[{node:1,mx:appliedMoment[0],my:appliedMoment[1],mz:appliedMoment[2]}]
 });
 const dofs=["ux_mm","uy_mm","uz_mm","rx_rad","ry_rad","rz_rad"];
 return {result,translation:dofs.slice(0,3).map(dof=>result.displacements.find(x=>x.node===1&&x.dof===dof).value),rotation:dofs.slice(3).map(dof=>result.displacements.find(x=>x.node===1&&x.dof===dof).value)};
}
const momentCovarianceBase=rotatedMomentCantilever(false),momentCovarianceRotated=rotatedMomentCantilever(true);
assert.equal(momentCovarianceBase.result.equilibrium.passed,true);
assert.equal(momentCovarianceRotated.result.equilibrium.passed,true);
const expectedMomentTranslation=rotate3(momentCovarianceBase.translation);
const expectedMomentRotation=rotate3(momentCovarianceBase.rotation);
for(let i=0;i<3;i++){
 assert.ok(Math.abs(momentCovarianceRotated.translation[i]-expectedMomentTranslation[i])<1e-8*Math.max(1,Math.abs(expectedMomentTranslation[i])),"nodal moment translation response must be covariant under arbitrary rigid rotation");
 assert.ok(Math.abs(momentCovarianceRotated.rotation[i]-expectedMomentRotation[i])<1e-8*Math.max(1,Math.abs(expectedMomentRotation[i])),"nodal moment rotation response must be covariant under arbitrary rigid rotation");
}
console.log("3D frame arbitrary-axis nodal-moment covariance regression passed.");
