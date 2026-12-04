const test=require('node:test');const assert=require('node:assert/strict');const vm=require('node:vm');const fs=require('node:fs');
test('portal extraction requires its secret and never saves to Supabase',async()=>{
 let calls=0;let response;const module={exports:{}};
 vm.runInNewContext(fs.readFileSync(require.resolve('../api/extract'),'utf8'),{module,Buffer,process:{env:{PARSER_PORTAL_SECRET:'test-secret'}},require:id=>id==='node:crypto'?require(id):{
  requirePost:()=>true,readJson:async()=>({text:'Rental flat',url:'https://example.com/1',images:[]}),getEnv:()=>({claudeApiKey:'test'}),callClaude:async()=>{calls++;return {price_month:1000}},buildSupabaseRow:({parsed})=>parsed,sendJson:(_res,status,body)=>{response={status,body}},sendError:(_res,error)=>{throw error},saveToSupabase:()=>{throw new Error('Must not save')}
 }});
 await module.exports({headers:{}},{});assert.equal(response.status,401);assert.equal(calls,0);
 await module.exports({headers:{authorization:'Bearer test-secret'}},{});assert.equal(response.status,200);assert.equal(response.body.row.price_month,1000);assert.equal(calls,1);
});
