const json=(statusCode,body)=>new Response(JSON.stringify(body),{
 status:statusCode,
 headers:{"Content-Type":"application/json; charset=utf-8","Cache-Control":"no-store"}
});
export default async (request)=>{
 if(request.method!=="GET")return json(405,{error:"Method not allowed"});
 const origin=request.headers.get("origin"),host=request.headers.get("host");
 if(origin&&host){try{if(new URL(origin).host!==host)return json(403,{error:"Origin rejected"});}catch{return json(403,{error:"Invalid origin"});}}
 const token=process.env.POSTHOG_PROJECT_TOKEN;
 if(!token)return json(503,{error:"Analytics is not configured"});
 // Project tokens are designed for browser use. Never expose personal or project secret API keys here.
 return json(200,{token,host:"https://eu.i.posthog.com"});
};
