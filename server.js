// Servidor de salas do QuizMath — HTTP comum (funciona em hospedagens como Render, Railway, Fly etc.)
// Rodar: node server.js   |   Porta: variável PORT (padrão 3000)
const http=require('http'),fs=require('fs'),path=require('path'),os=require('os');
const dir=__dirname,PORT=process.env.PORT||3000,rooms={};
const MAX_BODY=20000,MAX_CLIENTS_PER_ROOM=300;
const types={'.html':'text/html;charset=utf-8','.js':'text/javascript;charset=utf-8','.css':'text/css','.csv':'text/csv'};
const okCode=c=>/^[A-Z0-9]{3,8}$/.test(c);
const indexFile=()=>{const l=fs.readdirSync(dir).filter(f=>/\.html?$/i.test(f));return l.includes('index.html')?'index.html':(l[0]||'index.html');};
function cors(res){res.setHeader('Access-Control-Allow-Origin','*');res.setHeader('Access-Control-Allow-Methods','GET,POST,OPTIONS');res.setHeader('Access-Control-Allow-Headers','Content-Type');}
http.createServer((req,res)=>{
  cors(res);
  if(req.method==='OPTIONS'){res.writeHead(204);return res.end();}
  const u=new URL(req.url,'http://x'),c=(u.searchParams.get('c')||'').toUpperCase();
  if(u.pathname==='/health'){res.writeHead(200,{'Content-Type':'text/plain'});return res.end('ok');}
  if(u.pathname==='/events'){
    if(!okCode(c)){res.writeHead(400);return res.end('codigo invalido');}
    const set=rooms[c]=rooms[c]||new Set();
    if(set.size>=MAX_CLIENTS_PER_ROOM){res.writeHead(429);return res.end('sala cheia');}
    res.writeHead(200,{'Content-Type':'text/event-stream','Cache-Control':'no-cache, no-transform',Connection:'keep-alive','X-Accel-Buffering':'no'});
    res.write(':ok\n\n');set.add(res);
    const ka=setInterval(()=>res.write(':\n\n'),20000);
    req.on('close',()=>{clearInterval(ka);set.delete(res);if(!set.size)delete rooms[c];});
    return;
  }
  if(u.pathname==='/send'&&req.method==='POST'){
    if(!okCode(c)){res.writeHead(400);return res.end('codigo invalido');}
    let b='';
    req.on('data',d=>{b+=d;if(b.length>MAX_BODY)req.destroy();});
    req.on('end',()=>{(rooms[c]||[]).forEach(r=>r.write('data: '+b.replace(/[\r\n]/g,'')+'\n\n'));res.end('ok');});
    return;
  }
  const f=u.pathname==='/'?indexFile():decodeURIComponent(u.pathname);
  const p=path.join(dir,path.normalize(f)),ext=path.extname(p).toLowerCase();
  if(!p.startsWith(dir)||p===__filename||!types[ext]){res.writeHead(404);return res.end('404');}
  fs.readFile(p,(e,d)=>{
    if(e){res.writeHead(404);return res.end('404');}
    res.writeHead(200,{'Content-Type':types[ext]});
    // quando o jogo é servido por este servidor, ele já usa as salas daqui (mesma origem)
    res.end(ext==='.html'?d.toString('utf8').replace('<head>','<head><script>window.QM_API=""</script>'):d);
  });
}).on('error',e=>{console.log(e.code==='EADDRINUSE'?'\n[ERRO] A porta '+PORT+' ja esta em uso. Feche outra janela do QuizMath (ou outro programa) e tente de novo.':'\n[ERRO] '+e.message);process.exit(1);}).listen(PORT,'0.0.0.0',()=>{
  console.log('\n=== QuizMath no ar === porta '+PORT);
  console.log('Neste PC: http://localhost:'+PORT);
  Object.values(os.networkInterfaces()).flat().filter(i=>i.family==='IPv4'&&!i.internal).forEach(i=>console.log('Na rede:   http://'+i.address+':'+PORT));
});
