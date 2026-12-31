// Optional LAN only. Never install a root certificate or change system trust.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto')
module.exports=(dir,ip)=>{
 const custom=process.env.RB_TLS_DIR
 const base=custom||path.join(dir,'tls-'+ip)
 const key=path.join(base,'key.pem'),cert=path.join(base,'cert.pem')
 if(!custom&&!fs.existsSync(cert)){
  fs.mkdirSync(base,{recursive:true,mode:0o700})
  const conf=path.join(base,'leaf.cnf')
  fs.writeFileSync(conf,'[req]\nprompt=no\ndistinguished_name=dn\nx509_extensions=leaf\n[dn]\nCN=RIFTBOUND Local\n[leaf]\nsubjectAltName=IP:'+ip+'\nbasicConstraints=critical,CA:FALSE\nextendedKeyUsage=serverAuth\nkeyUsage=critical,digitalSignature,keyEncipherment\n')
  require('node:child_process').execFileSync('openssl',['req','-x509','-newkey','rsa:2048','-nodes','-days','180','-sha256','-keyout',key,'-out',cert,'-config',conf],{stdio:'ignore'})
 }
 const tls={key:fs.readFileSync(key),cert:fs.readFileSync(cert)}
 const x=new crypto.X509Certificate(tls.cert)
 if(!x.checkIP(ip)||Date.parse(x.validTo)<Date.now())throw Error('请更新局域网证书')
 return tls
}
