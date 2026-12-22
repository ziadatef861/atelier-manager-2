import {createServer} from 'node:http';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {ApiService} from './service';
const service=new ApiService(resolve(process.env.ATELIER_API_DATA??'.api-development-data'),readFileSync(process.env.ATELIER_ISSUER_PUBLIC_KEY??'config/issuer-public.pem','utf8'),resolve('packages/shared/src/legacy/main/db/migrations'));
const server=createServer(async(req,res)=>{
 res.setHeader('Content-Type','application/json');res.setHeader('Cache-Control','no-store');
 try{
  if(req.method!=='POST'){res.writeHead(405);res.end(JSON.stringify({error:'POST required'}));return;}
  const chunks:Buffer[]=[];let size=0;for await(const c of req){size+=c.length;if(size>1024*1024)throw new Error('Request too large');chunks.push(c);}
  const payload=JSON.parse(Buffer.concat(chunks).toString()),token=(req.headers.authorization??'').replace(/^Bearer /,'');let result:unknown;
  if(req.url==='/v1/bootstrap')result=service.bootstrap(payload);
  else if(req.url==='/v1/login/challenge')result=service.challenge(payload);
  else if(req.url==='/v1/login')result=service.login(payload);
  else if(req.url==='/v1/command')result=service.command(token,payload);
  else if(req.url==='/v1/worker/invite')result=service.invite(token);
  else if(req.url==='/v1/worker/join')result=service.join(payload);
  else if(req.url==='/v1/worker/state')result=service.setWorkerState(token,payload);
  else {res.writeHead(404);res.end(JSON.stringify({error:'Not found'}));return;}
  res.end(JSON.stringify({ok:true,data:result}));
 }catch(error){res.writeHead(400);res.end(JSON.stringify({ok:false,error:error instanceof Error?error.message:'Request denied'}));}
});
// Local development only. Production requires a TLS-terminating host and persistent durable storage.
server.listen(Number(process.env.PORT??4318),'127.0.0.1');
process.on('SIGINT',()=>server.close(()=>{service.close();process.exit(0);}));
