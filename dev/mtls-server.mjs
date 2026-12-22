import https from "node:https"; import fs from "node:fs";
https.createServer({key:fs.readFileSync("srv.key"),cert:fs.readFileSync("srv.crt"),ca:fs.readFileSync("ca.crt"),requestCert:true,rejectUnauthorized:true},(req,res)=>{
  const cn=req.socket.getPeerCertificate().subject?.CN;
  console.log(new Date().toISOString(),req.url,"client=",cn,"cookie=",req.headers.cookie??"none");
  res.setHeader("Set-Cookie","sid=abc123; Path=/");
  res.end("<title>mtls ok</title>hello "+cn);
}).listen(8443,"127.0.0.1");
