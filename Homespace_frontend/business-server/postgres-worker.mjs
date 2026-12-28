import {workerData} from "node:worker_threads";
import pg from "pg";

const {port,signal,url,schema}=workerData;
const flag=new Int32Array(signal);
const target=new URL(url);
const local=["localhost","127.0.0.1","[::1]"].includes(target.hostname);
const options={
  host:target.hostname,port:Number(target.port||5432),user:decodeURIComponent(target.username),
  password:decodeURIComponent(target.password),database:target.pathname.slice(1),
  ssl:local?false:{rejectUnauthorized:true,...(process.env.HOMESPACE_PG_CA?{ca:process.env.HOMESPACE_PG_CA.replaceAll("\\n","\n")}: {})},
  connectionTimeoutMillis:8000,query_timeout:15000
};
pg.types.setTypeParser(20,value=>{
  const n=Number(value);
  if(!Number.isSafeInteger(n))throw Error("Integer out of range");
  return n;
});
let client;
let inTransaction=false;
async function connect(){
  const db=new pg.Client(options);
  db.on("error",()=>{if(client===db)client=null;});
  await db.connect();
  if(local){
    await db.query("CREATE SCHEMA IF NOT EXISTS "+schema);
    await db.query("REVOKE ALL ON SCHEMA "+schema+" FROM PUBLIC");
  }
  await db.query("SET search_path TO "+schema);
  await db.query("SET statement_timeout TO 12000");
  if((await db.query("SELECT current_schema() AS name")).rows[0].name!==schema)throw Error("Missing private schema");
  client=db;
}
port.on("message",async ({sql,args})=>{
  try{
    if(!client && inTransaction){
      if(sql!=="ROLLBACK")throw Error("Connection lost during transaction");
      inTransaction=false;
    }
    if(!client)await connect();
    const result=await client.query(sql,args);
    if(sql==="BEGIN")inTransaction=true;
    if(sql==="COMMIT"||sql==="ROLLBACK")inTransaction=false;
    port.postMessage({rows:result.rows||[],changes:result.rowCount||0});
  }catch(e){
    port.postMessage({error:e.code||"PG_CONNECTION_ERROR"});
  }finally{
    Atomics.store(flag,0,1);
    Atomics.notify(flag,0);
  }
});
