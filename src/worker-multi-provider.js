/* Stream Wallet additive multi-provider API scaffold.
 * No provider is enabled until its real adapter, merchant approval, secrets,
 * webhook signature verification and idempotency have been implemented/tested.
 */
const PROVIDERS=[
 {id:"paymob",name:"Paymob",env:"PAYMOB"},
 {id:"myfatoorah",name:"MyFatoorah",env:"MYFATOORAH"},
 {id:"fawry",name:"Fawry Pay",env:"FAWRY"},
 {id:"cib_paynow",name:"CIB PayNow",env:"CIB_PAYNOW"},
 {id:"xpay",name:"XPay",env:"XPAY"}
];
const json=(body,status=200)=>new Response(JSON.stringify(body),{status,headers:{"content-type":"application/json; charset=utf-8","cache-control":"no-store","x-content-type-options":"nosniff"}});
function providerStatus(p,env){
 const prefix=p.env+"_";
 return {id:p.id,name:p.name,enabled:false,approvalRecorded:env[prefix+"APPROVED"]==="true",credentialsPresent:Boolean(env[prefix+"API_KEY"]&&env[prefix+"API_SECRET"]&&env[prefix+"WEBHOOK_SECRET"]),adapterReady:env[prefix+"ADAPTER_READY"]==="true",reason:"provider_adapter_not_implemented"};
}
export default {async fetch(request,env){
 const url=new URL(request.url);
 if(request.method==="GET"&&url.pathname==="/api/payment/methods"){
  const providers=PROVIDERS.map(p=>providerStatus(p,env));
  return json({enabledCount:0,providers});
 }
 if(request.method==="POST"&&url.pathname==="/api/payment/checkout"){
  let body;try{body=await request.json()}catch{return json({error:"invalid_json"},400)}
  if(!PROVIDERS.some(p=>p.id===body.provider))return json({error:"unsupported_provider"},400);
  const amount=Number(body.amount);
  if(!Number.isFinite(amount)||amount<=0||amount>1000000)return json({error:"invalid_amount"},400);
  return json({error:"provider_adapter_not_ready",message:"No payment was created. Complete merchant onboarding and implement/test the provider adapter first."},503);
 }
 if(request.method==="POST"&&url.pathname.startsWith("/api/payment/webhook/"))
  return json({error:"webhook_adapter_not_ready",message:"No wallet balance was changed."},503);
 return json({error:"not_found"},404);
}};
