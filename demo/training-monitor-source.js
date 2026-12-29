/* Generated from training-monitoring-v2.html by tools/sync-training-monitor.cjs. SHA256 0c78ae6f72fd57e6f841b6f250cc1d45430b8ca4f706838cf7d4abe980919830 */
(()=>{const de={ResizeObserver:window.ResizeObserver};($e=>{(function(z){"use strict";const J=new Set(["iso","front","right"]),ie=new Set(["dark","light"]),C={embedding:"#14B8A6",norm:"#38BDF8",attention:"#3B82F6",linear:"#4F46E5",head:"#7C3AED",mlp:"#A855F7",act:"#8B5CF6",gate:"#F59E0B",moe:"#EA580C",comm:"#06B6D4",decoder:"#0D9488",input:"#A855F7",output:"#38BDF8",parameter:"#3B82F6",state:"#8B5CF6"},ee={iso:{rx:-18,ry:-34},front:{rx:0,ry:0},right:{rx:0,ry:-90}},se=[{label:"Input RMSNorm",ids:["attn_norm"]},{label:"Attention TP/SP AllGather",ids:["attn_all_gather"]},{label:"Q / KV Latent Linear",ids:["q_a_proj","kv_a_proj"]},{label:"Q / KV Causal Conv1D",ids:["q_causal_conv","kv_causal_conv"]},{label:"Q / KV Residual Add",ids:["q_residual_add","kv_residual_add"]},{label:"Q / KV LayerNorm",ids:["q_a_norm","kv_a_norm"]},{label:"Q / KV Up Linear",ids:["q_b_proj","kv_b_proj"]},{label:"Query / Key / Value",ids:["query_tensor","key_tensor"]},{label:"Sparse FlashAttention",ids:["attention_core"]},{label:"Output Causal Conv1D",ids:["o_causal_conv"]},{label:"Output Residual Add",ids:["o_residual_add"]},{label:"Output Projection",ids:["o_proj"]},{label:"Attention TP/SP Reduce-Scatter",ids:["attn_reduce_scatter"]},{label:"Post Attention RMSNorm",ids:["post_attention_norm"]},{label:"mHC Attention Merge",ids:["mhc_attention_post"]},{label:"Pre-MLP RMSNorm",ids:["pre_mlp_norm"]},{label:"Dense FFN TP/SP AllGather",ids:["moe_all_gather"]},{label:"Dense Gate / Up Linear",ids:["dense_gate_up"]},{label:"Dense SiLU × Multiply",ids:["dense_silu"]},{label:"Dense Down Linear",ids:["dense_down"]},{label:"Dense FFN TP/SP Reduce-Scatter",ids:["moe_reduce_scatter"]},{label:"Router · Top-8",ids:["gate"]},{label:"EP Dispatch · fused A2A",ids:["a2a_dispatch"]},{label:"Expert Pool",ids:["expert_pool"]},{label:"Shared Expert",ids:["shared_expert"]},{label:"EP Combine · fused A2A",ids:["a2a_combine"]},{label:"Routed + Shared Add",ids:["moe_branch_add"]},{label:"Post-MLP RMSNorm",ids:["post_mlp_norm"]},{label:"mHC FFN Merge",ids:["ffn_residual_add"]},{label:"Block Post RMSNorm",ids:["block_post_norm"]}],te={id:"openpangu-flash",label:"openPangu-2.0-Flash",layerCount:46,depthGap:46,frontLayer:23,firstMoeLayer:2,denseLayers:[0,1],dsaLayers:[0,3,6,9,12,15,18,21,24,27,30,33,36,39,42,45],blockPostLayers:[0,4,9,14,19,24,29,34,39],routedExperts:256,topK:8,stageRanges:[[0,11],[12,22],[23,34],[35,45]],representativeLayers:[0,12,23,35],sideRows:se},Le=[{label:"Input RMSNorm",ids:["input_norm"]},{label:"Q / K / V Projection",ids:["q_proj","k_proj","v_proj"]},{label:"RoPE",ids:["q_rope","k_rope"]},{label:"FlashAttention · GQA",ids:["attention_core"]},{label:"Output Projection",ids:["o_proj"]},{label:"Attention Residual Add",ids:["attn_residual_add"]},{label:"Post-Attention RMSNorm",ids:["post_attn_norm"]},{label:"Gate / Up Linear",ids:["ffn_gate_up"]},{label:"SiLU × Multiply",ids:["ffn_act"]},{label:"Down Linear",ids:["ffn_down"]},{label:"FFN Residual Add",ids:["ffn_residual_add"]}],Se={id:"qwen2-7b",label:"Qwen2-7B",layerCount:28,depthGap:46,frontLayer:14,firstMoeLayer:28,denseLayers:Array.from({length:28},(a,r)=>r),dsaLayers:[],blockPostLayers:[],routedExperts:0,topK:0,stageRanges:[[0,6],[7,13],[14,20],[21,27]],representativeLayers:[0,7,14,21],sideRows:Le,heads:28,kvHeads:4,mtp:!1,residualLabel:"Residual stream"},le={"openpangu-flash":te,"qwen2-7b":Se},B=(a,r,s)=>Math.max(r,Math.min(s,a)),R=a=>String(a??"").replace(/[&<>"']/g,r=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[r]),Me=(a,r=document)=>typeof a=="string"?r.querySelector(a):a;function Pe(a,r=""){const s=String(r).split(/\s+/).filter(Boolean).map(n=>n==="is-tiny"?"opv-cssdeck-node--tiny":n==="is-wide"?"opv-cssdeck-node--wide":n==="is-add"?"opv-cssdeck-node--add":n==="is-compact-add"?"opv-cssdeck-node--compact-add":"").filter(Boolean).join(" ");return`<button type="button" class="pto-model-deck__node opv-cssdeck-node ${R(r)} ${s}" data-node="${R(a.id)}" data-op="${R(a.op||"linear")}" style="left:${a.x}px;top:${a.y}px;width:${a.w}px;height:${a.h}px">${R(a.label)}</button>`}function pe(a,r="mid"){return r==="top"?{x:a.x+a.w/2,y:a.y}:r==="bottom"?{x:a.x+a.w/2,y:a.y+a.h}:{x:a.x+a.w/2,y:a.y+a.h/2}}function Q(a,r,{width:s=720,height:n=1180}={}){const p=r.map(b=>{const y=a[b[0]],u=a[b[1]];if(!y||!u)return"";const o=pe(y,b[3]||"bottom"),l=pe(u,b[4]||"top"),w=b[5]||{},D=(o.y+l.y)/2,i=w.mode==="elbow"&&Number.isFinite(w.viaX)?`M${o.x} ${o.y}L${w.viaX} ${o.y}L${w.viaX} ${l.y}L${l.x} ${l.y}`:Math.abs(o.x-l.x)<10?`M${o.x} ${o.y}L${l.x} ${l.y}`:`M${o.x} ${o.y}C${o.x} ${D},${l.x} ${D},${l.x} ${l.y}`;return`<path data-kind="${R(b[2]||"activation")}" data-edge="${R(b[2]||"activation")}" data-source="${R(b[0])}" data-target="${R(b[1])}" d="${i}"></path>`}).join("");return`<svg class="pto-model-deck__edges opv-cssgraph__edges" viewBox="0 0 ${s} ${n}" aria-hidden="true">${p}</svg>`}function d(a,r,s,n,p,b,y,u,o,l=""){const w={id:s,label:n,op:p,x:b,y,w:u,h:o};r[s]=w,a.push(Pe(w,l))}function G(a,r,s,n,p,b){return`<div class="pto-model-deck__cluster opv-cssgraph__cluster" style="left:${r}px;top:${s}px;width:${n}px;height:${p}px;--cluster-color:${b}"><span>${R(a)}</span></div>`}function Ce(a){const r={x:300,y:700,w:140,h:52},s={x:260,y:688,w:236,h:126};return a.expert_pool={...r,id:"expert_pool",op:"moe"},`<div class="pto-model-deck__experts opv-cssdeck-experts is-collapsed" data-node="expert_pool" data-op="moe" role="button" tabindex="0" aria-expanded="false" aria-label="Expert Pool · 72 experts" data-collapsed-x="${r.x}" data-collapsed-y="${r.y}" data-collapsed-w="${r.w}" data-collapsed-h="${r.h}" data-expanded-x="${s.x}" data-expanded-y="${s.y}" data-expanded-w="${s.w}" data-expanded-h="${s.h}" style="left:${r.x}px;top:${r.y}px;width:${r.w}px;height:${r.h}px"></div>`}function Fe(a,r){return r.id==="qwen2-7b"?Ae(a,r):Ee(a,r)}function Ae(a,r){const s=r.stageRanges.findIndex(([w,D])=>a>=w&&a<=D),n=r.representativeLayers.includes(a),p=r.stageRanges[s],b=r.heads||28,y=r.kvHeads||4,u={},o=[];o.push(`<div class="pto-model-deck__layer-label opv-cssgraph__layer-label">L${a}<span>PP${s} · L${p[0]}-${p[1]} · GQA ${b}:${y} · qkv+bias</span></div>`),o.push(G(`Attention · GQA ${b}:${y} · TP/SP`,60,88,600,510,"var(--pto-model-deck-attention)")),o.push(G("SwiGLU FFN · TP/SP",90,732,540,246,"var(--pto-model-deck-linear)")),d(o,u,"mhc_state_in","X_l · residual state","mhc-state",500,14,190,28,"is-tiny"),d(o,u,"input_norm","Input RMSNorm","norm",270,106,180,36),d(o,u,"q_proj","Q Projection","linear",70,198,170,34),d(o,u,"k_proj","K Projection · GQA","linear",275,198,170,34),d(o,u,"v_proj","V Projection · GQA","linear",480,198,170,34),d(o,u,"q_rope","Q RoPE","act",70,290,170,28,"is-tiny"),d(o,u,"k_rope","K RoPE","act",275,290,170,28,"is-tiny"),d(o,u,"attention_core",`FlashAttention · GQA ${b}:${y}`,"attention",230,382,260,42,"is-wide"),d(o,u,"o_proj","Output Projection","linear",270,474,180,34),d(o,u,"attn_residual_add","+","add",348,566,24,24,"is-add is-compact-add"),d(o,u,"post_attn_norm","Post-Attention RMSNorm","norm",270,658,180,34),d(o,u,"ffn_gate_up","Gate / Up Projection","linear",262,750,196,34),d(o,u,"ffn_act","SwiGLU · SiLU × Mul","act",270,842,180,32),d(o,u,"ffn_down","Down Projection","linear",264,934,192,34),d(o,u,"ffn_residual_add","+","add",348,1026,24,24,"is-add is-compact-add"),d(o,u,"mhc_state_out","X_{l+1} · residual state","mhc-state",500,1118,190,28,"is-tiny");const l=[["mhc_state_in","input_norm","state-spine"],["input_norm","q_proj"],["input_norm","k_proj"],["input_norm","v_proj"],["q_proj","q_rope"],["k_proj","k_rope"],["q_rope","attention_core"],["k_rope","attention_core"],["v_proj","attention_core"],["attention_core","o_proj"],["o_proj","attn_residual_add"],["mhc_state_in","attn_residual_add","residual","right","right",{mode:"elbow",viaX:668}],["attn_residual_add","post_attn_norm"],["post_attn_norm","ffn_gate_up"],["ffn_gate_up","ffn_act"],["ffn_act","ffn_down"],["ffn_down","ffn_residual_add"],["attn_residual_add","ffn_residual_add","residual","right","right",{mode:"elbow",viaX:668}],["ffn_residual_add","mhc_state_out","state-spine"]];return`<section class="pto-model-deck__layer opv-cssdeck-card${a===r.frontLayer?" is-front-layer":""}" data-layer="${a}" data-stage="${s}" data-stage-role="${n?"first":"repeat"}" data-stage-sample="true" style="--deck-opacity:${(1-.38*(a/Math.max(1,r.layerCount-1))).toFixed(3)};transform:translate3d(0,0,${-a*r.depthGap}px)"><div class="pto-model-deck__graph opv-cssgraph">${Q(u,l,{height:1160})}${o.join("")}</div></section>`}function Ee(a,r){const s=r.stageRanges.findIndex(([D,i])=>a>=D&&a<=i),n=r.representativeLayers.includes(a),p=a<r.firstMoeLayer,b=r.stageRanges[s],y=r.blockPostLayers.includes(a),u=r.dsaLayers.includes(a)?"DSA":"SWA",o={},l=[];l.push(`<div class="pto-model-deck__layer-label opv-cssgraph__layer-label">L${a}<span>PP${s} · L${b[0]}-${b[1]} · ${p?"Dense":"MoE"} · ${u}${y?" · block-post":""}</span></div>`),l.push(G("Sparse MLA Attention · TP/SP",72,48,576,570,"var(--pto-model-deck-attention)")),l.push(G(p?"Dense FFN · TP/SP":"MoE FFN · EP dispatch_combine",92,650,536,390,p?"var(--pto-model-deck-linear)":"var(--pto-model-deck-moe)")),d(l,o,"mhc_state_in","X_l · mHC state ×4","mhc-state",500,14,190,30,"is-tiny"),d(l,o,"attn_norm","Input RMSNorm","norm",270,68,180,36),d(l,o,"attn_all_gather","TP/SP AllGather","comm",270,116,180,30,"is-tiny"),d(l,o,"q_a_proj","Q Latent Linear","linear",98,154,176,32),d(l,o,"kv_a_proj","KV Latent Linear","linear",446,154,176,32),d(l,o,"q_causal_conv","Q Causal Conv1D","act",98,194,176,28,"is-tiny"),d(l,o,"kv_causal_conv","KV Causal Conv1D","act",446,194,176,28,"is-tiny"),d(l,o,"q_residual_add","+","add",172,228,24,24,"is-add is-compact-add"),d(l,o,"kv_residual_add","+","add",520,228,24,24,"is-add is-compact-add"),d(l,o,"q_a_norm","Q LayerNorm","norm",98,256,176,28,"is-tiny"),d(l,o,"kv_a_norm","KV LayerNorm","norm",446,256,176,28,"is-tiny"),d(l,o,"q_b_proj","Q Up Linear","linear",98,290,176,32),d(l,o,"kv_b_proj","KV Up Linear","linear",446,290,176,32),d(l,o,"query_tensor","Query","linear",156,328,118,24,"is-tiny"),d(l,o,"key_tensor","Key / Value","linear",446,328,130,24,"is-tiny"),d(l,o,"attention_core","Sparse FlashAttention","attention",250,366,220,38,"is-wide"),d(l,o,"o_causal_conv","Output Causal Conv1D","act",270,414,180,28,"is-tiny"),d(l,o,"o_residual_add","+","add",348,448,24,24,"is-add is-compact-add"),d(l,o,"o_proj","Output Projection","linear",270,476,180,30,"is-tiny"),d(l,o,"attn_reduce_scatter","TP/SP Reduce-Scatter","comm",270,514,180,26,"is-tiny"),d(l,o,"post_attention_norm","Post Attention RMSNorm","norm",270,548,180,30,"is-tiny"),d(l,o,"mhc_attention_post","mHC Attention Merge","attention",270,586,180,30,"is-tiny"),d(l,o,"pre_mlp_norm","Pre-MLP RMSNorm","norm",270,624,180,32),p?(d(l,o,"moe_all_gather","TP/SP AllGather","comm",270,680,180,28,"is-tiny"),d(l,o,"dense_gate_up","Gate / Up Linear","linear",262,718,196,32),d(l,o,"dense_silu","SiLU × Multiply","act",270,760,180,30),d(l,o,"dense_down","Dense Down Linear","linear",264,800,192,32),d(l,o,"moe_reduce_scatter","TP/SP Reduce-Scatter","comm",270,842,180,28,"is-tiny")):(d(l,o,"gate","Router · Top-8","gate",98,678,150,32),d(l,o,"a2a_dispatch","EP Dispatch · fused A2A","comm",98,720,150,28,"is-tiny"),l.push(Ce(o)),d(l,o,"a2a_combine","EP Combine · fused A2A","comm",293,824,180,28,"is-tiny"),d(l,o,"shared_expert","Shared Expert","mlp",508,700,140,52),d(l,o,"moe_branch_add","+","add",344,866,32,28,"is-add")),d(l,o,"post_mlp_norm","Post-MLP RMSNorm","norm",270,914,180,32),d(l,o,"ffn_residual_add","mHC FFN Merge","attention",270,954,180,30,"is-tiny"),y&&d(l,o,"block_post_norm","Block Post RMSNorm","norm",270,994,180,30,"is-tiny"),d(l,o,"mhc_state_out","X_{l+1} · mHC state ×4","mhc-state",500,1044,190,28,"is-tiny");const w=[["mhc_state_in","attn_norm","state-spine"],["attn_norm","attn_all_gather","comm"],["attn_all_gather","q_a_proj"],["attn_all_gather","kv_a_proj"],["q_a_proj","q_causal_conv"],["q_a_proj","q_residual_add","residual"],["q_causal_conv","q_residual_add"],["q_residual_add","q_a_norm"],["q_a_norm","q_b_proj"],["q_b_proj","query_tensor"],["kv_a_proj","kv_causal_conv"],["kv_a_proj","kv_residual_add","residual"],["kv_causal_conv","kv_residual_add"],["kv_residual_add","kv_a_norm"],["kv_a_norm","kv_b_proj"],["kv_b_proj","key_tensor"],["query_tensor","attention_core"],["key_tensor","attention_core"],["attention_core","o_causal_conv"],["attention_core","o_residual_add","residual"],["o_causal_conv","o_residual_add"],["o_residual_add","o_proj"],["o_proj","attn_reduce_scatter","comm"],["attn_reduce_scatter","post_attention_norm","comm"],["post_attention_norm","mhc_attention_post"],["mhc_state_in","mhc_attention_post","residual","right","right",{mode:"elbow",viaX:668}],["mhc_attention_post","pre_mlp_norm"]];return p?w.push(["pre_mlp_norm","moe_all_gather","comm"],["moe_all_gather","dense_gate_up"],["dense_gate_up","dense_silu"],["dense_silu","dense_down"],["dense_down","moe_reduce_scatter"],["moe_reduce_scatter","post_mlp_norm","comm"]):w.push(["pre_mlp_norm","gate"],["gate","a2a_dispatch","comm"],["a2a_dispatch","expert_pool","comm"],["expert_pool","a2a_combine","comm"],["a2a_combine","moe_branch_add"],["pre_mlp_norm","shared_expert"],["shared_expert","moe_branch_add"],["moe_branch_add","post_mlp_norm"]),w.push(["post_mlp_norm","ffn_residual_add"],["mhc_attention_post","ffn_residual_add","residual","right","right",{mode:"elbow",viaX:668}]),y?w.push(["ffn_residual_add","block_post_norm"],["block_post_norm","mhc_state_out","state-spine"]):w.push(["ffn_residual_add","mhc_state_out","state-spine"]),`<section class="pto-model-deck__layer opv-cssdeck-card${a===r.frontLayer?" is-front-layer":""}" data-layer="${a}" data-stage="${s}" data-stage-role="${n?"first":"repeat"}" data-stage-sample="true" style="--deck-opacity:${(1-.38*(a/45)).toFixed(3)};transform:translate3d(0,0,${-a*r.depthGap}px)"><div class="pto-model-deck__graph opv-cssgraph">${Q(o,w)}${l.join("")}</div></section>`}function ce(a,r){const s=a==="input",n={},p=[];if(s){d(p,n,"token_ids","Token IDs","input",20,34,112,30,"is-tiny"),d(p,n,"positions","Position IDs","input",148,34,112,30,"is-tiny"),d(p,n,"attention_context","Attention Context","input",276,34,150,30,"is-tiny"),d(p,n,"embedding_weight","Embedding Weight","parameter",526,34,154,30,"is-tiny"),d(p,n,"embedding","Parallel Embedding","embedding",270,82,180,32,"is-tiny"),n.decoder_entry_depth={x:595,y:154,w:0,h:0},n.decoder_entry_front={x:360,y:178,w:0,h:0};const u=[["token_ids","embedding"],["positions","embedding"],["attention_context","embedding"],["embedding_weight","embedding","parameter"],["embedding","decoder_entry_depth","model-spine-depth"],["embedding","decoder_entry_front","model-spine-front"]];return`<section class="pto-model-deck__static pto-model-deck__static--input opv-cssdeck-static opv-cssdeck-static--input" style="transform:translate3d(0,0,${r.depthGap*1.55}px)"><div class="pto-model-deck__static-title opv-cssdeck-static__title">Model input · source checked</div>${Q(n,u,{height:178})}${p.join("")}</section>`}d(p,n,"final_norm","Final RMSNorm","norm",270,34,180,32,"is-tiny"),d(p,n,"lm_head_weight","LM Head Weight","parameter",70,82,140,30,"is-tiny"),d(p,n,"lm_head","LM Head","head",270,82,180,32,"is-tiny"),d(p,n,"logits_allgather","Logits All-Gather","comm",270,128,180,32,"is-tiny"),d(p,n,"logits","Logits","output",270,174,180,32,"is-tiny");const b=[["decoder_exit_depth","final_norm","model-spine-depth"],["decoder_exit_front","final_norm","model-spine-front"],["decoder_exit_block","final_norm","model-spine-block"],["final_norm","lm_head"],["lm_head","logits_allgather","comm"],["logits_allgather","logits"],["lm_head_weight","lm_head","parameter"]],y=r.mtp!==!1;return y&&(p.push(G("Multi Token Predictor · L46–L48 ×3",200,244,320,274,"var(--pto-model-deck-attention)")),d(p,n,"mtp_input_norms","MTP Input Norms","norm",270,268,180,30,"is-tiny"),d(p,n,"mtp_eh_proj","EH Projection","linear",270,314,180,30,"is-tiny"),d(p,n,"mtp_decoder_layer","MTP Decoder ×3","decoder",270,360,180,30,"is-tiny"),d(p,n,"mtp_head_weight","MTP Head Weight","parameter",70,406,140,30,"is-tiny"),d(p,n,"mtp_shared_head","MTP Shared Head","head",270,406,180,30,"is-tiny"),d(p,n,"mtp_logits","MTP Logits","output",270,452,180,30,"is-tiny"),b.push(["final_norm","mtp_input_norms","activation","right","right",{mode:"elbow",viaX:548}],["mtp_input_norms","mtp_eh_proj"],["mtp_eh_proj","mtp_decoder_layer"],["mtp_decoder_layer","mtp_shared_head"],["mtp_head_weight","mtp_shared_head","parameter"],["mtp_shared_head","mtp_logits"])),n.decoder_exit_depth={x:595,y:-66,w:0,h:0},n.decoder_exit_front={x:360,y:-126,w:0,h:0},n.decoder_exit_block={x:360,y:-86,w:0,h:0},`<section class="pto-model-deck__static pto-model-deck__static--output opv-cssdeck-static opv-cssdeck-static--output" style="transform:translate3d(0,0,${-(r.layerCount+.5)*r.depthGap}px)"><div class="pto-model-deck__static-title opv-cssdeck-static__title">Main output${y?" + MTP tail":""} · source checked</div>${Q(n,b,{height:526})}${p.join("")}</section>`}function Ne(a,r={}){return`${r.showChrome===!1?"":`<div class="pto-model-deck__title">${R(a.label)}<span>CSS 3D · ${a.layerCount} layers</span></div>
      <div class="pto-model-deck__toolbar" data-stage-ui>
        <div class="pto-model-deck__control" role="group" aria-label="视图切换">${["iso","front","right"].map(n=>`<button class="pto-model-deck__button" type="button" data-deck-view="${n}">${n==="iso"?"3D":n==="front"?"正视":"侧视"}</button>`).join("")}</div>
        <div class="pto-model-deck__control"><button class="pto-model-deck__button" type="button" data-theme-toggle>浅色</button></div>
        <div class="pto-model-deck__control"><button class="pto-model-deck__button" type="button" data-deck-fit>适配</button><span class="pto-model-deck__readout" data-deck-readout>100%</span></div>
      </div>`}
      <div class="pto-model-deck__viewport">
        <div class="pto-model-deck__scene opv-cssdeck__scene">${ce("input",a)}${Array.from({length:a.layerCount},(n,p)=>Fe(p,a)).join("")}${ce("output",a)}</div>
        <svg class="pto-model-deck__interlayer-spine" aria-hidden="true"></svg>
        <svg class="pto-model-deck__side-guides" aria-label="侧视 PP 分割与 residual state 主干"></svg>
        <div class="pto-model-deck__pp-groups" aria-label="PP 分组标注"></div>
        <div class="pto-model-deck__side-labels" aria-label="侧视算子标注"></div>
      </div>`}function Re(a){const r=typeof a.preset=="string"?le[a.preset]:a.preset,s=a.config||r||te;return{...te,...s,sideRows:s.sideRows||se}}function me(a,r={}){const s=Me(a);if(!s)return null;const n=Re(r);s.classList.add("pto-model-deck"),s.dataset.sharedPattern="model-architecture-3d-deck",s.innerHTML=Ne(n,r),s.style.setProperty("--pto-model-deck-depth-gap",`${n.depthGap}px`);const p=s.querySelector(".pto-model-deck__viewport"),b=s.querySelector(".pto-model-deck__scene"),y=s.querySelector(".pto-model-deck__interlayer-spine"),u=s.querySelector(".pto-model-deck__side-guides"),o=s.querySelector(".pto-model-deck__pp-groups"),l=s.querySelector(".pto-model-deck__side-labels"),w=s.querySelector("[data-deck-readout]"),D=ie.has(r.initialTheme)?r.initialTheme:document.documentElement.dataset.theme==="light"?"light":"dark",i={view:J.has(r.initialView)?r.initialView:"iso",theme:D,zoom:Number(r.initialZoom)||.5,rx:-18,ry:-34,panX:0,panY:0,selected:null};let E=null,V=0,_e=!1;function qe(){const e=z.PtoModelGraphvizPattern?.modelArchitectureColormap?.({nodes:[],clusters:[]},{theme:i.theme}),t=e?.semanticColors||{},m=e?.ioColors||{},c=(_,v)=>typeof _=="string"?_:_?.raw||_?.color||v,h={embedding:c(t["sem:embedding"],C.embedding),norm:c(t["sem:norm"],C.norm),attention:c(t["sem:attention"],C.attention),linear:c(t["sem:linear"],C.linear),head:c(t["sem:head"],C.head),mlp:c(t["sem:mlp"],C.mlp),act:c(t["sem:act"],C.act),gate:c(t["sem:gate"],C.gate),moe:c(t["sem:moe"],C.moe),comm:c(t["sem:comm"],C.comm),decoder:c(t["module:decoder"],C.decoder),input:c(m.input,C.input),output:c(m.output,C.output),parameter:c(m.parameter,C.parameter),state:c(m.state,C.state)};i.theme==="light"&&(h.input=h.output=h.parameter=h.state="#D7D7D7"),Object.entries(h).forEach(([_,v])=>s.style.setProperty(`--pto-model-deck-${_}`,v))}function je(){return i.pivot||{x:0,y:0,z:-(n.layerCount-1)*n.depthGap/2}}function ue(){const e=je();return`scale(${i.zoom}) rotateX(${i.rx}deg) rotateY(${i.ry}deg) translate3d(${-e.x}px,${-e.y}px,${-e.z}px)`}function O(){b.style.left=`calc(50% + ${i.panX}px)`,b.style.top=`calc(50% + ${i.panY}px)`,b.style.transform=ue(),w&&(w.textContent=`${Math.round(i.zoom*100)}%`),U()}function I(){s.dataset.view=i.view,s.querySelectorAll("[data-deck-view]").forEach(t=>{const m=t.dataset.deckView===i.view;t.classList.toggle("is-active",m),t.setAttribute("aria-pressed",String(m))});const e=s.querySelector("[data-theme-toggle]");if(e){const t=i.theme==="light";e.textContent=t?"深色":"浅色",e.title=t?"切换深色模式":"切换浅色模式",e.setAttribute("aria-label",e.title),e.setAttribute("aria-pressed",String(t))}}function he(e){return i.view=J.has(e)?e:"iso",Object.assign(i,ee[i.view]),i.panX=0,i.panY=0,I(),K(),H(),r.onViewChange?.(i.view,N),N}function oe(e){return i.theme=ie.has(e)?e:"dark",s.parentElement.dataset.theme=i.theme,qe(),I(),U(),r.onThemeChange?.(i.theme,N),N}function ge(e){return i.zoom=B(Number(e)||i.zoom,.12,1.2),O(),r.onZoomChange?.(i.zoom,N),N}function H(){const e=Math.max(1,p.clientWidth),t=Math.max(1,p.clientHeight),m=i.view==="front"?Math.min(e/850,t/1810):i.view==="right"?Math.min(e/3e3,t/1900):Math.min(e/1850,t/2050);return i.zoom=B(m,.12,i.view==="front"?1.05:.86),O(),N}function ze(e){const t=B(Number(e)||0,0,n.layerCount-1);return s.querySelectorAll(".pto-model-deck__layer").forEach(m=>m.classList.toggle("is-front-layer",Number(m.dataset.layer)===t)),K(),U(),N}function De(e){const t=e.querySelector(".pto-model-deck__edges");t&&t.querySelectorAll('path[data-source="expert_pool"],path[data-target="expert_pool"]').forEach(m=>{const c=e.querySelector(`[data-node="${CSS.escape(m.dataset.source)}"]`),h=e.querySelector(`[data-node="${CSS.escape(m.dataset.target)}"]`);if(!c||!h)return;const _=(M,g)=>({x:M.offsetLeft+M.offsetWidth/2,y:g==="top"?M.offsetTop:M.offsetTop+M.offsetHeight}),v=_(c,"bottom"),$=_(h,"top"),F=(v.y+$.y)/2;m.setAttribute("d",`M${v.x} ${v.y}C${v.x} ${F},${$.x} ${F},${$.x} ${$.y}`)})}function K(){s.querySelectorAll(".pto-model-deck__layer").forEach(e=>{const t=e.querySelector(".pto-model-deck__experts");t&&(t.classList.remove("is-expanded"),t.classList.add("is-collapsed"),t.setAttribute("aria-expanded","false"),["x","y","w","h"].forEach((m,c)=>{t.style[c<2?m==="x"?"left":"top":m==="w"?"width":"height"]=`${t.dataset[`collapsed${m.toUpperCase()}`]}px`}),t.childElementCount&&t.replaceChildren(),De(e))})}function ae(e,t){s.querySelectorAll(".pto-model-deck__node.is-selected,.pto-model-deck__experts.is-selected,.pto-model-deck__layer.is-selected").forEach(h=>h.classList.remove("is-selected"));const c=(Number.isFinite(Number(t))?s.querySelector(`.pto-model-deck__layer[data-layer="${CSS.escape(String(t))}"]`):s)?.querySelector(`[data-node="${CSS.escape(String(e))}"]`);return c?.classList.add("is-selected"),c?.closest(".pto-model-deck__layer")?.classList.add("is-selected"),i.selected=c?{nodeId:e,layer:t}:null,y.querySelectorAll("[data-source-layer]").forEach(h=>{const _=Number(t);h.classList.toggle("is-selected",Number.isFinite(_)&&(Number(h.dataset.sourceLayer)===_||Number(h.dataset.targetLayer)===_))}),r.onNodeSelect?.(i.selected,c,N),c}function Te(e,t,m){const c=new DOMPoint(e.x,e.y,e.z,1).matrixTransform(t),h=Math.max(1,m.perspective-c.z),_=m.perspective/h;return{x:m.originX+(m.sceneLeft+c.x-m.originX)*_,y:m.originY+(m.sceneTop+c.y-m.originY)*_,z:c.z}}function Be(){const e=p.clientWidth,t=p.clientHeight;if(!e||!t||!z.DOMPoint||typeof z.DOMMatrixReadOnly>"u"&&typeof z.DOMMatrix>"u")return null;const m=z.DOMMatrixReadOnly||z.DOMMatrix,c=new m(ue()),h=parseFloat(getComputedStyle(p).perspective)||9e3;return{width:e,height:t,matrix:c,metrics:{perspective:h,originX:e/2,originY:t/2,sceneLeft:e/2+i.panX,sceneTop:t/2+i.panY}}}function Xe(){const e=v=>-v*n.depthGap,_=Array.from({length:n.layerCount-1},(v,$)=>({sourceLayer:$,targetLayer:$+1,stageBoundary:n.stageRanges.some(([F])=>F===$+1),points:[{x:235,y:468,z:e($)},{x:408,y:468,z:e($)},{x:408,y:-561,z:e($+1)},{x:235,y:-561,z:e($+1)}]}));return _.unshift({sourceLayer:-1,targetLayer:0,kind:"input",points:[{x:0,y:-602,z:n.depthGap*1.55},{x:408,y:-602,z:n.depthGap*1.55},{x:408,y:-561,z:0},{x:235,y:-561,z:0}]}),_.push({sourceLayer:n.layerCount-1,targetLayer:n.layerCount,kind:"output",points:[{x:235,y:468,z:e(n.layerCount-1)},{x:408,y:468,z:e(n.layerCount-1)},{x:408,y:570,z:-(n.layerCount+.5)*n.depthGap},{x:0,y:570,z:-(n.layerCount+.5)*n.depthGap}]}),_}function Ge(){if(y.innerHTML="",!["iso","right"].includes(i.view))return;const e=Be();e&&(y.setAttribute("viewBox",`0 0 ${e.width} ${e.height}`),Xe().forEach(t=>{const m=t.points.map(_=>Te(_,e.matrix,e.metrics)),c=document.createElementNS("http://www.w3.org/2000/svg","path"),h=Number(i.selected?.layer);c.dataset.sourceLayer=String(t.sourceLayer),c.dataset.targetLayer=String(t.targetLayer),t.kind&&(c.dataset.kind=t.kind),t.stageBoundary&&(c.dataset.stageBoundary="true"),Number.isFinite(h)&&(t.sourceLayer===h||t.targetLayer===h)&&c.classList.add("is-selected"),c.setAttribute("d",`M${m[0].x.toFixed(1)},${m[0].y.toFixed(1)}C${m[1].x.toFixed(1)},${m[1].y.toFixed(1)} ${m[2].x.toFixed(1)},${m[2].y.toFixed(1)} ${m[3].x.toFixed(1)},${m[3].y.toFixed(1)}`),y.appendChild(c)}))}function Oe(){if(u.innerHTML="",i.view!=="right")return;const e=p.clientWidth,t=p.clientHeight,m=Array.from(s.querySelectorAll(".pto-model-deck__layer[data-layer]")),c=p.getBoundingClientRect();if(!e||!t||!m.length)return;u.setAttribute("viewBox",`0 0 ${e} ${t}`);const h=(k,f,L,S,q)=>{const T=m.filter(P=>Number(P.dataset.layer)>=k&&Number(P.dataset.layer)<=f),A=T.flatMap(P=>L.map(Ue=>P.querySelector(`[data-node="${Ue}"]`)).filter(Boolean));if(!T.length||!A.length)return;const j=T.map(P=>P.getBoundingClientRect()),ye=A.map(P=>P.getBoundingClientRect()),ne=Math.min(...j.map(P=>P.left))-c.left-7,we=Math.max(...j.map(P=>P.right))-c.left+7,re=Math.min(...ye.map(P=>P.top))-c.top-9,Ke=Math.max(...ye.map(P=>P.bottom))-c.top+9,X=document.createElementNS("http://www.w3.org/2000/svg","rect");X.classList.add("pto-model-deck__side-ffn-band",`is-${S}`),X.setAttribute("x",ne.toFixed(1)),X.setAttribute("y",re.toFixed(1)),X.setAttribute("width",Math.max(8,we-ne).toFixed(1)),X.setAttribute("height",Math.max(8,Ke-re).toFixed(1)),X.setAttribute("rx","8"),u.appendChild(X);const Y=document.createElementNS("http://www.w3.org/2000/svg","text");Y.classList.add("pto-model-deck__side-ffn-label",`is-${S}`),Y.setAttribute("x",((ne+we)/2).toFixed(1)),Y.setAttribute("y",(re-8).toFixed(1)),Y.textContent=q,u.appendChild(Y)};h(0,Math.min(1,n.layerCount-1),["moe_all_gather","dense_gate_up","dense_silu","dense_down","moe_reduce_scatter"],"dense","Dense FFN · L0–L1 · ×2"),n.layerCount>n.firstMoeLayer&&h(n.firstMoeLayer,n.layerCount-1,["gate","a2a_dispatch","expert_pool","shared_expert","a2a_combine","moe_branch_add"],"moe",`MoE FFN · L${n.firstMoeLayer}–L${n.layerCount-1} · ×${n.layerCount-n.firstMoeLayer}`);const _=m.map(k=>k.querySelector('[data-node="mhc_state_in"]')).filter(Boolean).map(k=>{const f=k.getBoundingClientRect();return{x:f.left+f.width/2-c.left,y:f.top+f.height/2-c.top}}).sort((k,f)=>k.x-f.x);if(!_.length)return;const v=_.reduce((k,f)=>k+f.y,0)/_.length,$=[-6,-2,2,6],F=k=>{const f=k?.getBoundingClientRect();return f?{x:f.left+f.width/2-c.left,y:f.top+f.height/2-c.top}:null},M=F(s.querySelector('.pto-model-deck__static--input [data-node="embedding"]')),g=F(s.querySelector('.pto-model-deck__static--output [data-node="final_norm"]'));$.forEach((k,f)=>{const L=v+k,S=_[0],q=_[_.length-1];if(M){const A=document.createElementNS("http://www.w3.org/2000/svg","path");A.classList.add("pto-model-deck__side-residual-connector"),A.dataset.stateRail=String(f),A.setAttribute("d",`M${M.x.toFixed(1)},${M.y.toFixed(1)}C${(M.x+24).toFixed(1)},${M.y.toFixed(1)} ${(S.x-24).toFixed(1)},${L.toFixed(1)} ${S.x.toFixed(1)},${L.toFixed(1)}`),u.appendChild(A)}if(g){const A=document.createElementNS("http://www.w3.org/2000/svg","path");A.classList.add("pto-model-deck__side-residual-connector"),A.dataset.stateRail=String(f),A.setAttribute("d",`M${q.x.toFixed(1)},${L.toFixed(1)}C${(q.x+24).toFixed(1)},${L.toFixed(1)} ${(g.x-24).toFixed(1)},${g.y.toFixed(1)} ${g.x.toFixed(1)},${g.y.toFixed(1)}`),u.appendChild(A)}const T=document.createElementNS("http://www.w3.org/2000/svg","path");T.classList.add("pto-model-deck__side-residual-spine"),T.dataset.stateRail=String(f),T.setAttribute("d",`M${S.x.toFixed(1)},${L.toFixed(1)}L${q.x.toFixed(1)},${L.toFixed(1)}`),u.appendChild(T),_.forEach(A=>{const j=document.createElementNS("http://www.w3.org/2000/svg","circle");j.classList.add("pto-model-deck__side-residual-dot"),j.dataset.stateRail=String(f),j.setAttribute("cx",A.x.toFixed(1)),j.setAttribute("cy",L.toFixed(1)),j.setAttribute("r","1.75"),u.appendChild(j)})});const x=document.createElementNS("http://www.w3.org/2000/svg","text");x.classList.add("pto-model-deck__side-residual-label"),x.setAttribute("x",(_[0].x+8).toFixed(1)),x.setAttribute("y",(v-10).toFixed(1)),x.textContent=n.residualLabel||"mHC residual state ×4",u.appendChild(x)}function He(){if(o.innerHTML="",i.view!=="right")return;const e=Array.from(s.querySelectorAll(".pto-model-deck__layer[data-layer]"));if(!e.length)return;const t=o.getBoundingClientRect(),m=e.map(h=>h.getBoundingClientRect()),c=Math.max(70,Math.min(...m.map(h=>h.top))-t.top-14);n.stageRanges.forEach(([h,_],v)=>{const $=e.filter(k=>Number(k.dataset.layer)>=h&&Number(k.dataset.layer)<=_),F=$.map(k=>k.getBoundingClientRect());if(!F.length)return;const M=Math.min(...F.map(k=>k.left))-t.left,g=Math.max(...F.map(k=>k.right))-t.left;if(v>0){const k=document.createElement("div");k.className="pto-model-deck__pp-group-divider",k.style.left=`${M}px`,k.style.top=`${c}px`,o.appendChild(k)}const x=document.createElement("div");x.className="pto-model-deck__pp-group-label",x.textContent=`PP${v} · L${h}–L${_}`,x.style.left=`${(M+g)/2}px`,x.style.top=`${c}px`,o.appendChild(x)})}function Ye(){if(l.innerHTML="",r.showSideLabels===!1||i.view!=="right")return;const e=l.getBoundingClientRect(),t=Array.from(s.querySelectorAll(".pto-model-deck__layer[data-layer]"));if(!t.length)return;const m=t.find(g=>Number(g.dataset.layer)===n.frontLayer)||t[0],c=[m,...t.filter(g=>g!==m)],h=t.map(g=>g.getBoundingClientRect()),_={left:Math.min(...h.map(g=>g.left))-e.left,right:Math.max(...h.map(g=>g.right))-e.left},v=n.sideRows.map(g=>{const x=g.ids.flatMap(S=>c.map(q=>q.querySelector(`[data-node="${CSS.escape(S)}"]`)).filter(Boolean));if(!x.length)return null;const k=x.map(S=>S.getBoundingClientRect()),f=k.reduce((S,q)=>S+q.top+q.height/2,0)/k.length-e.top,L=getComputedStyle(x[0]).backgroundColor;return{row:g,nodes:x,y:f,color:L}}).filter(Boolean).sort((g,x)=>g.y-x.y),$=148,F=e.width-_.right>=$+22,M=F?_.right+14:_.left-14;v.forEach((g,x)=>{const k=x?Math.abs(g.y-v[x-1].y):1/0,f=x<v.length-1?Math.abs(v[x+1].y-g.y):1/0,L=document.createElement("button");L.type="button",L.className="pto-model-deck__side-rule",L.style.cssText=`left:${_.left}px;top:${g.y}px;width:${Math.max(8,_.right-_.left)}px;height:${B(Math.min(k,f)-2,8,18)}px;--side-color:${g.color}`,L.addEventListener("click",()=>ae(g.row.ids[0]));const S=document.createElement("div");S.className=`pto-model-deck__side-label${F?"":" is-left"}`,S.textContent=g.row.label,S.style.cssText=`left:${M}px;top:${g.y}px;--side-color:${g.color}`,l.append(L,S)})}function Qe(){V=0,!_e&&(Ge(),Oe(),He(),Ye(),r.onOverlay?.({view:i.view,viewport:p,root:s,config:n,api:N}))}function U(){V||(V=requestAnimationFrame(Qe))}function ke(e){e.button!==0||e.target.closest("[data-stage-ui],button")||(E={id:e.pointerId,x:e.clientX,y:e.clientY,rx:i.rx,ry:i.ry,panX:i.panX,panY:i.panY,pan:i.view!=="iso"||e.metaKey||e.ctrlKey},p.setPointerCapture?.(e.pointerId),p.classList.add("is-grabbing"))}function be(e){if(!E||e.pointerId!==E.id)return;const t=e.clientX-E.x,m=e.clientY-E.y;E.pan?(i.panX=E.panX+t,i.panY=E.panY+m):(i.ry=B(E.ry+t*.24,-82,82),i.rx=B(E.rx-m*.24,-74,74)),O()}function W(e){if(!(!E||e.pointerId!==E.id)){E=null,p.classList.remove("is-grabbing");try{p.releasePointerCapture?.(e.pointerId)}catch{}}}function fe(e){e.target.closest("[data-stage-ui]")||(e.preventDefault(),ge(i.zoom*Math.exp(-e.deltaY*.0012)))}function xe(e){const t=e.target.closest(".pto-model-deck__node,.pto-model-deck__experts");t&&(e.stopPropagation(),ae(t.dataset.node,Number(t.closest(".pto-model-deck__layer")?.dataset.layer)))}function Ve(){H()}s.querySelectorAll("[data-deck-view]").forEach(e=>e.addEventListener("click",()=>he(e.dataset.deckView))),s.querySelector("[data-theme-toggle]")?.addEventListener("click",()=>oe(i.theme==="light"?"dark":"light")),s.querySelector("[data-deck-fit]")?.addEventListener("click",H);const Z=r.externallyManaged===!0;Z||(p.addEventListener("pointerdown",ke),p.addEventListener("pointermove",be),p.addEventListener("pointerup",W),p.addEventListener("pointercancel",W),p.addEventListener("wheel",fe,{passive:!1}),b.addEventListener("click",xe));const ve=!Z&&z.ResizeObserver?new ResizeObserver(Ve):null;ve?.observe(s);function Ie(e={}){return J.has(e.view)&&(i.view=e.view),Number.isFinite(Number(e.rx))&&(i.rx=Number(e.rx)),Number.isFinite(Number(e.ry))&&(i.ry=Number(e.ry)),Number.isFinite(Number(e.zoom))&&(i.zoom=B(Number(e.zoom),.12,1.35)),Number.isFinite(Number(e.panX))&&(i.panX=Number(e.panX)),Number.isFinite(Number(e.panY))&&(i.panY=Number(e.panY)),e.pivot&&["x","y","z"].every(t=>Number.isFinite(Number(e.pivot[t])))&&(i.pivot={x:Number(e.pivot.x),y:Number(e.pivot.y),z:Number(e.pivot.z)}),I(),K(),O(),N}const N={root:s,state:i,config:n,setView:he,setTheme:oe,setZoom:ge,setPose:Ie,refresh:U,fit:H,setFrontLayer:ze,selectNode:ae,destroy(){_e=!0,cancelAnimationFrame(V),ve?.disconnect(),Z||(p.removeEventListener("pointerdown",ke),p.removeEventListener("pointermove",be),p.removeEventListener("pointerup",W),p.removeEventListener("pointercancel",W),p.removeEventListener("wheel",fe),b.removeEventListener("click",xe))}};return oe(i.theme),Object.assign(i,ee[i.view]),K(),Z?(I(),O()):requestAnimationFrame(H),N}z.PtoModelArchitecture3dDeck={PRESETS:le,VIEW_POSES:ee,render:me,mount:me}})($e)})(de),window.MS_TRAINING_V2={progress:`<div class="wzh-timemachine-card wzh-tm-widget" id="progressTopbar" title="训练进度 · 点击查看时光全景（拖动轨道回放历史 step）"><div class="wzh-tm-compact"><div class="wzh-tm-track" id="progressTrack"><div class="wzh-tm-live" id="progressLive"></div><div class="wzh-tm-fill" id="progressFill"></div><div class="wzh-tm-thumb" id="progressThumb" role="slider" tabindex="0"
                   aria-label="时光机回放进度" aria-valuemin="0" aria-valuenow="0" aria-valuemax="0"></div></div><span class="wzh-tm-compact-steps"><span id="progressStepCurrent">--</span><span class="wzh-tm-sep" aria-hidden="true">/</span><span class="wzh-tm-total" id="progressStepTotal">--</span></span><span class="wzh-tm-compact-elapsed"><span class="wzh-tm-compact-divider"></span><strong id="progressElapsed">--</strong></span></div></div>`,graph:`<section id="opvHost" class="opv-app pto-model-graphviz-pattern-page" data-embed="1"><header class="opv-topbar" style="justify-content:flex-end; border-bottom:0;"><span class="wzh-graph-inline-title">整网图</span><span class="opv-topbar-title" id="hif8OverflowTitle">溢出率</span><div class="opv-actions"><span class="seg-lbl">视图</span><span class="seg" id="deckViewSeg" title="模型架构投影方式"><button class="segbtn" type="button" data-deck-view="front" title="正视：单层完整算子图">正视</button><button class="segbtn on" type="button" data-deck-view="right" title="侧视：按算子行看全网深度">侧视</button></span><span class="tsep"></span><button class="btn btn-ghost" type="button" id="zoomOut">-</button><button class="btn btn-ghost" type="button" id="zoomReset">Fit</button><button class="btn btn-ghost" type="button" id="zoomIn">+</button><span class="tsep"></span><span class="seg-lbl">算子染色</span><span class="seg" id="opColorSeg" title="整网算子染色方式"><button class="segbtn" type="button" data-c="off" onclick="setOpColorMode('off')" title="不染色（中性）">关</button><button class="segbtn on" type="button" data-c="cat" onclick="setOpColorMode('cat')" title="按算子类别：归一化/线性/注意力/MoE">类别</button></span><span class="tsep"></span><div class="deck-metric-dd" id="deckMetricDD"><button class="btn btn-ghost" type="button" id="deckMetricDDBtn" aria-haspopup="true" aria-expanded="false" title="逐层指标曲线：选择叠加显示在整网图上的逐层指标"><span id="deckMetricDDLabel">已选 4 项层指标</span><svg class="deck-metric-dd__caret" viewBox="0 0 10 6" fill="none" aria-hidden="true"><path d="M1 1l4 4 4-4" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/></svg></button></div></div></header><section class="opv-stage pto-model-architecture-stage" id="deckStage" aria-label="openPangu-2.0-Flash 模型架构 3D 层叠图"></section></section>`,tabs:`<div class="pto-ide-frame__terminal-tablist twin-dock-tablist" role="tablist" aria-label="底部面板"><button class="pto-ide-frame__terminal-tab twin-dock-tab is-selected" type="button" role="tab"
                          id="dockTabLog" data-dock-tab="log"
                          aria-selected="true" aria-controls="dockPanelLog">日志</button><button class="pto-ide-frame__terminal-tab twin-dock-tab" type="button" role="tab"
                          id="dockTabTimeline" data-dock-tab="timeline"
                          aria-selected="false" aria-controls="twinTimelineBody" tabindex="-1">Timeline</button><button class="pto-ide-frame__terminal-tab twin-dock-tab" type="button" role="tab"
                          id="dockTabPerf" data-dock-tab="perf"
                          aria-selected="false" aria-controls="dockPanelPerf" tabindex="-1">性能</button><button class="pto-ide-frame__terminal-tab twin-dock-tab" type="button" role="tab"
                          id="dockTabArtifacts" data-dock-tab="artifacts"
                          aria-selected="false" aria-controls="dockPanelArtifacts" tabindex="-1">制品</button><button class="pto-ide-frame__terminal-tab twin-dock-tab" type="button" role="tab"
                          id="dockTabFeed" data-dock-tab="feed"
                          aria-selected="false" aria-controls="dockPanelFeed" tabindex="-1">事件流</button></div>`,css:`.pto-model-deck {
  --pto-model-deck-card-width: 720px;
  --pto-model-deck-card-height: 1180px;
  --pto-model-deck-depth-gap: 46px;
  --pto-model-deck-perspective: 9000px;
  --pto-model-deck-embedding: #14B8A6;
  --pto-model-deck-norm: #38BDF8;
  --pto-model-deck-attention: #3B82F6;
  --pto-model-deck-linear: #4F46E5;
  --pto-model-deck-head: #7C3AED;
  --pto-model-deck-mlp: #A855F7;
  --pto-model-deck-act: #8B5CF6;
  --pto-model-deck-gate: #F59E0B;
  --pto-model-deck-moe: #EA580C;
  --pto-model-deck-comm: #06B6D4;
  --pto-model-deck-decoder: #0D9488;
  --pto-model-deck-input: #A855F7;
  --pto-model-deck-output: #38BDF8;
  --pto-model-deck-parameter: #3B82F6;
  --pto-model-deck-state: #8B5CF6;
  position: relative;
  min-width: 0;
  min-height: 0;
  height: 100%;
  overflow: hidden;
  isolation: isolate;
  color: var(--foreground);
  background:
    radial-gradient(120% 95% at 52% 42%, color-mix(in srgb, var(--primary) 5%, transparent), transparent 48%),
    radial-gradient(132% 112% at 52% 44%, transparent 56%, color-mix(in srgb, var(--background) 82%, transparent) 100%);
}

.pto-model-deck__toolbar {
  position: absolute;
  z-index: 60;
  top: 12px;
  right: 12px;
  display: flex;
  align-items: center;
  gap: var(--space-2);
  pointer-events: auto;
}

.pto-model-deck__title {
  position: absolute;
  z-index: 55;
  top: 14px;
  left: 16px;
  display: flex;
  align-items: center;
  gap: var(--space-2);
  font: var(--text-title-2);
  font-weight: 800;
  pointer-events: none;
}

.pto-model-deck__title span {
  height: var(--tag-height);
  display: inline-flex;
  align-items: center;
  padding: 0 var(--tag-padding-x);
  border: 1px solid var(--comp-tag-border);
  border-radius: var(--tag-radius);
  background: var(--comp-tag-bg);
  color: var(--foreground-secondary);
  font: var(--text-label);
}

.pto-model-deck__control {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  min-height: 36px;
  padding: 3px;
  border: 1px solid color-mix(in srgb, var(--foreground) 13%, transparent);
  border-radius: var(--radius-pill);
  background: color-mix(in srgb, var(--background-elevated) 88%, transparent);
}

.pto-model-deck__button {
  appearance: none;
  height: 28px;
  min-width: 42px;
  padding: 0 10px;
  border: 0;
  border-radius: var(--radius-pill);
  background: transparent;
  color: var(--foreground-muted);
  font: 700 12px/1 var(--font-sans);
  cursor: pointer;
}

.pto-model-deck__button:hover,
.pto-model-deck__button:focus-visible {
  background: var(--state-hover);
  color: var(--foreground);
  outline: none;
}

.pto-model-deck__button.is-active {
  background: var(--primary);
  color: var(--primary-foreground);
}

.pto-model-deck__readout {
  min-width: 46px;
  text-align: center;
  color: var(--foreground-secondary);
  font: var(--text-mono);
}

.pto-model-deck__viewport {
  position: absolute;
  inset: 0;
  overflow: hidden;
  perspective: var(--pto-model-deck-perspective);
  perspective-origin: 50% 50%;
  cursor: grab;
  touch-action: none;
  user-select: none;
}

.pto-model-deck__viewport.is-grabbing { cursor: grabbing; }
.pto-model-deck[data-view="front"] .pto-model-deck__viewport,
.pto-model-deck[data-view="right"] .pto-model-deck__viewport { perspective: none; }

.pto-model-deck__scene {
  position: absolute;
  left: 50%;
  top: 50%;
  width: 0;
  height: 0;
  transform-style: preserve-3d;
  transform-origin: 0 0;
  will-change: transform;
}

.pto-model-deck__layer,
.pto-model-deck__static {
  position: absolute;
  left: calc(var(--pto-model-deck-card-width) / -2);
  top: calc(var(--pto-model-deck-card-height) / -2);
  width: var(--pto-model-deck-card-width);
  height: var(--pto-model-deck-card-height);
  box-sizing: border-box;
  transform-style: preserve-3d;
  opacity: var(--deck-opacity, 1);
}

.pto-model-deck__graph { position:absolute; inset:0; transform-style:preserve-3d; }
.pto-model-deck__static { left:-360px; top:auto; width:720px; height:120px; }
.pto-model-deck__static--input { top:-700px; height:178px; }
.pto-model-deck__static--output { top:520px; height:526px; }
.pto-model-deck__layer:hover,
.pto-model-deck__layer.is-selected { --deck-opacity: 1; }

.pto-model-deck[data-view="iso"] .pto-model-deck__layer[data-stage-role="first"] {
  opacity: 1;
}

.pto-model-deck[data-view="iso"] .pto-model-deck__layer[data-stage-role="repeat"] {
  opacity: .08;
  --pto-model-deck-norm: var(--foreground-muted);
  --pto-model-deck-attention: var(--foreground-muted);
  --pto-model-deck-linear: var(--foreground-muted);
  --pto-model-deck-embedding: var(--foreground-muted);
  --pto-model-deck-head: var(--foreground-muted);
  --pto-model-deck-mlp: var(--foreground-muted);
  --pto-model-deck-act: var(--foreground-muted);
  --pto-model-deck-gate: var(--foreground-muted);
  --pto-model-deck-moe: var(--foreground-muted);
  --pto-model-deck-comm: var(--foreground-muted);
  --pto-model-deck-decoder: var(--foreground-muted);
  --pto-model-deck-input: var(--foreground-muted);
  --pto-model-deck-output: var(--foreground-muted);
  --pto-model-deck-parameter: var(--foreground-muted);
  --pto-model-deck-state: var(--foreground-muted);
}
.pto-model-deck[data-view="iso"] .pto-model-deck__layer[data-stage-role="repeat"] .pto-model-deck__node,
.pto-model-deck[data-view="iso"] .pto-model-deck__layer[data-stage-role="repeat"] .pto-model-deck__experts {
  background:var(--node-color);
  box-shadow:none;
}
.pto-model-deck[data-view="iso"] .pto-model-deck__layer[data-stage-role="repeat"]:hover,
.pto-model-deck[data-view="iso"] .pto-model-deck__layer[data-stage-role="repeat"].is-hover {
  opacity: 1;
  --pto-model-deck-norm: inherit;
  --pto-model-deck-attention: inherit;
  --pto-model-deck-linear: inherit;
  --pto-model-deck-embedding: inherit;
  --pto-model-deck-head: inherit;
  --pto-model-deck-mlp: inherit;
  --pto-model-deck-act: inherit;
  --pto-model-deck-gate: inherit;
  --pto-model-deck-moe: inherit;
  --pto-model-deck-comm: inherit;
  --pto-model-deck-decoder: inherit;
  --pto-model-deck-input: inherit;
  --pto-model-deck-output: inherit;
  --pto-model-deck-parameter: inherit;
  --pto-model-deck-state: inherit;
}
.pto-model-deck[data-view="iso"] .pto-model-deck__layer[data-stage-role="repeat"]:hover .pto-model-deck__node,
.pto-model-deck[data-view="iso"] .pto-model-deck__layer[data-stage-role="repeat"]:hover .pto-model-deck__experts,
.pto-model-deck[data-view="iso"] .pto-model-deck__layer[data-stage-role="repeat"].is-hover .pto-model-deck__node,
.pto-model-deck[data-view="iso"] .pto-model-deck__layer[data-stage-role="repeat"].is-hover .pto-model-deck__experts {
  background:linear-gradient(180deg,var(--node-color) 0%,color-mix(in srgb,var(--node-color) 75%,#000) 100%);
  box-shadow:inset 0 0 8px rgba(255,255,255,.25),inset 0 1px 0 rgba(255,255,255,.15),0 2px 5px rgba(0,0,0,.18);
}
.pto-model-deck[data-view="iso"] .pto-model-deck__layer[data-stage-role="repeat"].is-selected {
  opacity: .28;
}
/* 正视只显示当前一层:其余 45 层用 display:none 彻底移出渲染/合成树(原来是 opacity:0,
   仍会被 3D 场景逐帧合成,是纯浪费)。正视下不读隐藏层几何(overlay 仅侧视用),故安全。 */
.pto-model-deck[data-view="front"] .pto-model-deck__layer { display: none; }
.pto-model-deck[data-view="front"] .pto-model-deck__layer.is-front-layer { display: block; opacity: 1; pointer-events: auto; }
.pto-model-deck[data-view="right"] .pto-model-deck__layer { opacity:1; pointer-events:none; }
.pto-model-deck[data-view="right"] .pto-model-deck__layer,
.pto-model-deck[data-view="right"] .pto-model-deck__static,
.pto-model-deck[data-view="right"] .pto-model-deck__node,
.pto-model-deck[data-view="right"] .pto-model-deck__experts { transform-style:preserve-3d; }

.pto-model-deck__layer-label,
.pto-model-deck__static-title {
  position: absolute;
  left: 18px;
  top: 16px;
  display: flex;
  align-items: center;
  gap: 8px;
  color: var(--foreground);
  font: 800 16px/1 var(--font-sans);
}
.pto-model-deck__layer-label span,
.pto-model-deck__static-title span { color: var(--foreground-muted); font: 700 11px/1 var(--font-mono); }

.pto-model-deck__cluster {
  position: absolute;
  box-sizing: border-box;
  border: 1px dashed color-mix(in srgb, var(--cluster-color) 36%, transparent);
  border-radius: 10px;
  background: color-mix(in srgb, var(--cluster-color) 5%, transparent);
  pointer-events: none;
}
.pto-model-deck__cluster span {
  position: absolute;
  left: 10px;
  top: -8px;
  padding: 0 5px;
  background: color-mix(in srgb, var(--background) 86%, transparent);
  color: color-mix(in srgb, var(--cluster-color) 74%, var(--foreground));
  font: 800 10px/1 var(--font-sans);
  text-transform: uppercase;
}

.pto-model-deck__node {
  position: absolute;
  box-sizing: border-box;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 6px 8px;
  border: 0;
  border-radius: var(--radius-md);
  background: linear-gradient(180deg, var(--node-color) 0%, color-mix(in srgb, var(--node-color) 75%, #000) 100%);
  box-shadow:
    inset 0 0 8px rgba(255,255,255,.25),
    inset 0 1px 0 rgba(255,255,255,.15),
    0 2px 5px rgba(0,0,0,.18);
  color: #fff;
  font: 800 11px/1.18 var(--font-sans);
  text-align: center;
  cursor: pointer;
}
.pto-model-deck__node:hover,
.pto-model-deck__node.is-selected {
  filter: brightness(1.04);
}
.pto-model-deck__node.is-selected {
  box-shadow:
    0 0 0 3px #fff,
    inset 0 0 8px rgba(255,255,255,.25),
    inset 0 1px 0 rgba(255,255,255,.15),
    0 2px 5px rgba(0,0,0,.18);
}
.pto-model-deck__node[data-op="norm"]{--node-color:var(--pto-model-deck-norm)}
.pto-model-deck__node[data-op="attention"]{--node-color:var(--pto-model-deck-attention)}
.pto-model-deck__node[data-op="linear"]{--node-color:var(--pto-model-deck-linear)}
.pto-model-deck__node[data-op="embedding"]{--node-color:var(--pto-model-deck-embedding)}
.pto-model-deck__node[data-op="head"]{--node-color:var(--pto-model-deck-head)}
.pto-model-deck__node[data-op="mlp"]{--node-color:var(--pto-model-deck-mlp)}
.pto-model-deck__node[data-op="act"]{--node-color:var(--pto-model-deck-act)}
.pto-model-deck__node[data-op="gate"]{--node-color:var(--pto-model-deck-gate)}
.pto-model-deck__node[data-op="moe"]{--node-color:var(--pto-model-deck-moe)}
.pto-model-deck__node[data-op="comm"]{--node-color:var(--pto-model-deck-comm)}
.pto-model-deck__node[data-op="decoder"]{--node-color:var(--pto-model-deck-decoder)}
.pto-model-deck__node[data-op="input"]{--node-color:var(--pto-model-deck-input)}
.pto-model-deck__node[data-op="output"]{--node-color:var(--pto-model-deck-output)}
.pto-model-deck__node[data-op="parameter"]{--node-color:var(--pto-model-deck-parameter)}
.pto-model-deck__node[data-op="state"]{--node-color:var(--pto-model-deck-state)}
.pto-model-deck__node[data-op="mhc-state"]{--node-color:var(--pto-model-deck-attention);padding-left:36px;overflow:hidden}
.pto-model-deck__node[data-op="mhc-state"]::before{content:"";position:absolute;left:10px;top:50%;width:17px;height:11px;transform:translateY(-50%);background:repeating-linear-gradient(to bottom,var(--pto-model-deck-attention) 0 1.4px,transparent 1.4px 3px)}
.pto-model-deck:not([data-view="right"]) .pto-model-deck__node[data-op="mhc-state"]{display:none}
.pto-model-deck__node[data-op="add"]{--node-color:var(--pto-model-deck-act)}
.pto-model-deck__node.is-tiny{min-height:26px;font-size:9.5px;border-radius:7px}
.pto-model-deck__node.is-wide{min-height:38px}
.pto-model-deck__node.is-add{min-height:28px;padding:0;border-radius:var(--radius-pill);font:900 17px/1 var(--font-sans)}
.pto-model-deck__node.is-add.is-compact-add{min-height:24px;font-size:14px}

.pto-model-deck__experts{--node-color:var(--pto-model-deck-moe);position:absolute;box-sizing:border-box;display:flex;align-items:center;justify-content:center;padding:6px 8px;border:0;border-radius:var(--radius-md);background:linear-gradient(180deg,var(--node-color) 0%,color-mix(in srgb,var(--node-color) 75%,#000) 100%);box-shadow:inset 0 0 8px rgba(255,255,255,.25),inset 0 1px 0 rgba(255,255,255,.15),0 2px 5px rgba(0,0,0,.18);color:#fff;font:800 11px/1.18 var(--font-sans);cursor:pointer}
.pto-model-deck__experts:hover{filter:brightness(1.04)}
.pto-model-deck__experts.is-selected{filter:brightness(1.04);box-shadow:0 0 0 3px #fff,inset 0 0 8px rgba(255,255,255,.25),inset 0 1px 0 rgba(255,255,255,.15),0 2px 5px rgba(0,0,0,.18)}
.pto-model-deck__experts.is-collapsed::before{content:"Expert Pool";position:static;padding:0;background:transparent;color:inherit;font:inherit}
.pto-model-deck__experts.is-expanded{display:grid;grid-template-columns:repeat(12,1fr);gap:3px;padding:12px;border:1px dashed color-mix(in srgb,var(--pto-model-deck-moe) 42%,transparent);border-radius:8px;background:color-mix(in srgb,var(--pto-model-deck-moe) 11%,transparent);box-shadow:none;color:transparent}
.pto-model-deck__experts.is-expanded::before{content:"Expert Pool · 72";position:absolute;left:10px;top:-8px;padding:0 5px;background:var(--background);color:var(--foreground-secondary);font:800 10px/1 var(--font-sans)}
.pto-model-deck__experts.is-expanded span{min-height:9px;border-radius:3px;background:color-mix(in srgb,var(--pto-model-deck-moe) 38%,var(--surface-1))}

.dc-board-graph[data-theme="light"] .pto-model-deck__node[data-op="input"],
.dc-board-graph[data-theme="light"] .pto-model-deck__node[data-op="output"],
.dc-board-graph[data-theme="light"] .pto-model-deck__node[data-op="parameter"],
.dc-board-graph[data-theme="light"] .pto-model-deck__node[data-op="state"] {
  background:var(--node-color);
  box-shadow:none;
  color:#1f2937;
}
.dc-board-graph[data-theme="light"] .pto-model-deck__node[data-op="input"].is-selected,
.dc-board-graph[data-theme="light"] .pto-model-deck__node[data-op="output"].is-selected,
.dc-board-graph[data-theme="light"] .pto-model-deck__node[data-op="parameter"].is-selected,
.dc-board-graph[data-theme="light"] .pto-model-deck__node[data-op="state"].is-selected { box-shadow:0 0 0 3px #fff; }

.pto-model-deck__edges { position:absolute; inset:0; overflow:visible; pointer-events:none; }
.pto-model-deck__edges path { fill:none; stroke:color-mix(in srgb,var(--foreground) 34%,transparent); stroke-width:1.6; }
.pto-model-deck__edges path[data-kind="comm"] { stroke:color-mix(in srgb,var(--pto-model-deck-comm) 62%,transparent); stroke-width:2; }
.pto-model-deck__edges path[data-kind="residual"]{stroke:color-mix(in srgb,var(--pto-model-deck-act) 70%,transparent);stroke-width:2.1;stroke-dasharray:6 5}
.pto-model-deck__edges path[data-kind="parameter"]{stroke:color-mix(in srgb,var(--pto-model-deck-state) 70%,transparent);stroke-dasharray:3 4}
.pto-model-deck__edges path[data-kind="model-spine-front"],.pto-model-deck__edges path[data-kind="model-spine-block"]{display:none}
.pto-model-deck[data-view="front"] .pto-model-deck__edges path[data-kind="model-spine-front"]{display:block}
.pto-model-deck[data-view="front"] .pto-model-deck__edges path[data-kind="model-spine-depth"],.pto-model-deck[data-view="front"] .pto-model-deck__layer .pto-model-deck__edges path[data-kind="state-spine"]{display:none}

/* ══ 侧视性能减重(training-monitoring-v2)════════════════════════════════════════
   侧视下 46 层同时在场,每层是 ~22px 的薄片:节点的渐变+双阴影、层内文字、层内连线
   在这个尺度上本就看不清,却要为 1451 个节点 + 1772 条连线逐帧栅格化,是卡顿主因。
   这里在 data-view="right" 下把它们压成扁平/隐藏(正视与下钻仍是单层,保留原有光泽):
     · 节点/专家池:渐变→扁平填充、去掉 inset/drop 双阴影、层内文字透明;
     · 层内连线 __edges:整块隐藏——层间数据流由屏幕坐标的 interlayer-spine/side-guides 另画,不受影响。
   可读的算子名与层间关系仍由 side-labels / 残差主干提供,信息不丢。 */
.pto-model-deck[data-view="right"] .pto-model-deck__node,
.pto-model-deck[data-view="right"] .pto-model-deck__experts {
  background: var(--node-color);
  box-shadow: none;
  color: transparent;
}
.pto-model-deck[data-view="right"] .pto-model-deck__node.is-selected {
  box-shadow: 0 0 0 2px #fff;
}
.pto-model-deck[data-view="right"] .pto-model-deck__edges { display: none; }

.pto-model-deck[data-view="right"] .pto-model-deck__layer::after,
.pto-model-deck[data-view="right"] .pto-model-deck__static::after {
  content:""; position:absolute; right:-1px; top:0; width:2px; height:100%;
  transform:rotateY(90deg); transform-origin:left center;
  pointer-events:none;
  background:color-mix(in srgb,var(--foreground-muted) 30%,transparent);
}
.pto-model-deck[data-view="right"] .pto-model-deck__node::after {
  content:""; position:absolute; left:100%; top:-1px; width:4px; height:calc(100% + 2px);
  transform:rotateY(90deg); transform-origin:left center;
  pointer-events:none;
  border:1px solid color-mix(in srgb,var(--node-color) 54%,transparent);
  border-radius:2px; background:color-mix(in srgb,var(--node-color) 72%,var(--surface-1)); box-shadow:0 0 5px color-mix(in srgb,var(--node-color) 22%,transparent);
}
.pto-model-deck[data-view="right"] .pto-model-deck__experts::after{content:"";position:absolute;left:100%;top:-1px;width:4px;height:calc(100% + 2px);transform:rotateY(90deg);transform-origin:left center;pointer-events:none;border:1px solid color-mix(in srgb,var(--pto-model-deck-moe) 54%,transparent);border-radius:2px;background:color-mix(in srgb,var(--pto-model-deck-moe) 72%,var(--surface-1));box-shadow:0 0 5px color-mix(in srgb,var(--pto-model-deck-moe) 22%,transparent)}
.pto-model-deck[data-view="right"] .pto-model-deck__experts.is-expanded::after{width:6px;border-color:color-mix(in srgb,var(--pto-model-deck-moe) 64%,transparent);background:color-mix(in srgb,var(--pto-model-deck-moe) 76%,var(--surface-1));box-shadow:0 0 6px color-mix(in srgb,var(--pto-model-deck-moe) 26%,transparent)}

.pto-model-deck__interlayer-spine,
.pto-model-deck__side-guides,
.pto-model-deck__pp-groups,
.pto-model-deck__side-labels { position:absolute; inset:0; overflow:hidden; pointer-events:none; }
.pto-model-deck__interlayer-spine { z-index:19; display:none; width:100%; height:100%; }
.pto-model-deck__side-guides{z-index:29;display:none;width:100%;height:100%}
.pto-model-deck[data-view="right"] .pto-model-deck__side-guides{display:block}
.pto-model-deck__side-ffn-band{stroke-width:1.5;stroke-dasharray:5 4;vector-effect:non-scaling-stroke}
.pto-model-deck__side-ffn-band.is-dense{fill:color-mix(in srgb,var(--primary) 7%,transparent);stroke:color-mix(in srgb,var(--primary) 58%,transparent)}
.pto-model-deck__side-ffn-band.is-moe{fill:color-mix(in srgb,var(--pto-model-deck-moe) 7%,transparent);stroke:color-mix(in srgb,var(--pto-model-deck-moe) 58%,transparent)}
.pto-model-deck__side-ffn-label{font:800 11px/1 var(--font-mono);text-anchor:middle;paint-order:stroke;stroke:var(--background);stroke-width:4px;stroke-linejoin:round}
.pto-model-deck__side-ffn-label.is-dense{fill:color-mix(in srgb,var(--primary) 78%,var(--foreground))}
.pto-model-deck__side-ffn-label.is-moe{fill:color-mix(in srgb,var(--pto-model-deck-moe) 78%,var(--foreground))}
.pto-model-deck__side-residual-spine{fill:none;stroke:var(--primary);stroke-width:1.35;stroke-opacity:.82;vector-effect:non-scaling-stroke;filter:drop-shadow(0 0 2px color-mix(in srgb,var(--primary) 34%,transparent))}
.pto-model-deck__side-residual-connector{fill:none;stroke:var(--primary);stroke-width:1.35;stroke-opacity:.68;vector-effect:non-scaling-stroke;stroke-linecap:round}
.pto-model-deck__side-residual-dot{fill:var(--background);stroke:var(--primary);stroke-width:1.15;vector-effect:non-scaling-stroke}
.pto-model-deck__side-residual-label{fill:color-mix(in srgb,var(--primary) 76%,var(--foreground));font:800 11px/1 var(--font-mono);paint-order:stroke;stroke:var(--background);stroke-width:4px;stroke-linejoin:round}
.pto-model-deck[data-view="iso"] .pto-model-deck__interlayer-spine { display:block; }
.pto-model-deck__interlayer-spine path { fill:none; stroke:color-mix(in srgb,var(--foreground) 28%,transparent); stroke-width:1; stroke-opacity:.25; vector-effect:non-scaling-stroke; stroke-linecap:round; stroke-linejoin:round; }
.pto-model-deck__interlayer-spine path[data-stage-boundary="true"] { stroke:color-mix(in srgb,var(--success) 58%,var(--foreground)); stroke-width:1.3; stroke-opacity:.42; }
.pto-model-deck__interlayer-spine path[data-kind="input"],
.pto-model-deck__interlayer-spine path[data-kind="output"] { stroke:color-mix(in srgb,var(--primary) 64%,var(--foreground)); stroke-width:1.3; stroke-opacity:.46; }
.pto-model-deck__interlayer-spine path.is-selected { stroke:var(--primary); stroke-width:2.6; stroke-opacity:1; }

.pto-model-deck__pp-groups { z-index:30; display:none; }
.pto-model-deck[data-view="right"] .pto-model-deck__pp-groups { display:block; }
.pto-model-deck__pp-group-label { position:absolute; transform:translate(-50%,-100%); padding-bottom:4px; color:var(--foreground-muted); font:700 11px/1 var(--font-mono); white-space:nowrap; }
.pto-model-deck__pp-group-divider { position:absolute; width:1px; height:16px; transform:translateX(-50%); background:color-mix(in srgb,var(--foreground-muted) 55%,transparent); }

.pto-model-deck__side-labels { z-index:31; display:none; }
.pto-model-deck[data-view="right"] .pto-model-deck__side-labels { display:block; }
.pto-model-deck__side-label { position:absolute; width:148px; min-height:16px; display:flex; align-items:center; gap:6px; transform:translateY(-50%); color:var(--foreground-secondary); font:500 9px/1.15 var(--font-mono); text-shadow:0 1px 4px var(--background),0 0 8px var(--background); white-space:nowrap; pointer-events:auto; cursor:pointer; }
.pto-model-deck__side-label.is-left{justify-content:flex-end;text-align:right;transform:translate(-100%,-50%)}
.pto-model-deck__side-label::before { content:""; width:8px; height:8px; flex:none; border-radius:2px; border:1px solid color-mix(in srgb,var(--side-color) 74%,var(--foreground)); background:var(--side-color); }
.pto-model-deck__side-label.is-left::before{order:2}
.pto-model-deck__side-rule { position:absolute; height:18px; transform:translateY(-50%); padding:0; border:0; border-radius:3px; background:transparent; pointer-events:auto; cursor:pointer; outline:none; }
.pto-model-deck__side-rule::after { content:""; position:absolute; left:0; right:0; top:50%; height:1px; background:color-mix(in srgb,var(--side-color) 28%,transparent); }

@media (max-width: 760px) {
  .pto-model-deck__title { display:none; }
  .pto-model-deck__toolbar { left:8px; right:8px; top:8px; flex-wrap:wrap; }
}
`,render:de.PtoModelArchitecture3dDeck.render}})();
