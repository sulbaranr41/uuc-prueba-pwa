import {createQaClient,operationId} from './qa-client.mjs';
// UI is mounted in the actual PWA favorite page or as a sandboxed web QA component.
// No state is saved to localStorage, caches, URL, or parent web page.
export function mountQaFavorite(root,{enabled=false,onAuthenticated=()=>{}}={}){
  let client=null,epoch=0,busy=false,current=null,unmounted=false,expiryTimer=null;
  const make=(tag,text)=>{const e=document.createElement(tag);if(text)e.textContent=text;return e;};
  const h=make('h3','Favorito ficticio · sincronización QA');
  const warning=make('p','Solo cuentas ficticias. No habilita datos privados ni cambia membresías.');
  const status=make('p','QA deshabilitado.');status.setAttribute('role','status');status.setAttribute('aria-live','polite');
  const form=make('div');form.setAttribute('role','group');form.setAttribute('aria-label','Credenciales de prueba QA');
  const select=make('select');select.setAttribute('aria-label','Cuenta ficticia QA');
  for(const email of ['qa-estandar@example.com','qa-no-autorizado@example.com']){const o=make('option',email);o.value=email;select.append(o);}
  const password=make('input');password.type='password';password.autocomplete='off';password.required=true;password.setAttribute('aria-label','Contraseña de prueba QA');
  const api=make('input');api.type='password';api.required=true;api.autocomplete='off';api.setAttribute('aria-label','Clave web Firebase QA');
  const label=(text,input)=>{let e=make('label',text);e.append(input);return e;};
  const login=make('button','Iniciar sesión QA');login.type='button';
  const refresh=make('button','Consultar favorito');const mark=make('button','Marcar favorito');const unmark=make('button','Quitar favorito');const logout=make('button','Cerrar y borrar sesión');
  for(const b of [refresh,mark,unmark,logout])b.type='button';
  form.append(label('Cuenta QA',select),label('Contraseña QA',password),label('Clave web QA',api),login);
  root.append(h,warning,status,form,refresh,mark,unmark,logout);
  function render(){
    form.hidden=!!client;
    login.disabled=busy||!enabled;refresh.disabled=busy||!client||!enabled;
    mark.disabled=busy||!current||current.favorite;unmark.disabled=busy||!current||!current.favorite;
    logout.disabled=!client;
  }
  function show(v){current=v;status.textContent=(v.conflict?'Conflicto; estado actualizado. ':'')+'Favorito: '+(v.favorite?'SÍ':'NO')+' · revisión '+v.revision;onAuthenticated(v);}
  function wipe(){password.value='';api.value='';current=null;}
  async function finish(message='Sesión cerrada.'){
    const c=client;epoch++;client=null;busy=false;clearTimeout(expiryTimer);expiryTimer=null;wipe();status.textContent=message;render();
    if(c)await c.close();
  }
  async function execute(fn,{loginAttempt=false}={}){
    if(busy||unmounted||!enabled)return;
    const e=epoch;busy=true;render();
    try{const v=await fn();if(e===epoch&&!unmounted)show(v);}
    catch{if(e===epoch&&!unmounted){
      if(loginAttempt)await finish('Inicio QA no validado.');else{current=null;status.textContent='Sin confirmación. Consulte el estado o cierre sesión; ninguna escritura se reintenta automáticamente.';onAuthenticated(null);}
    }}
    finally{if(e===epoch&&!unmounted){busy=false;render();}}
  }
  function start(){if(!enabled||busy||client)return;
    const p=password.value,k=api.value;wipe();client=createQaClient({enabled});
    expiryTimer=setTimeout(()=>{void finish('Sesión QA finalizada por tiempo máximo.');},600000);
    execute(()=>client.signIn(select.value,p,k),{loginAttempt:true});
  }
  login.addEventListener('click',start);
  for(const input of [password,api])input.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();start();}});
  refresh.addEventListener('click',()=>execute(()=>client.read()));
  function update(value){if(!current||!client)return;const rev=current.revision,id=operationId();execute(()=>client.write(value,rev,id));}
  mark.addEventListener('click',()=>update(true));unmark.addEventListener('click',()=>update(false));
  logout.addEventListener('click',()=>finish());
  if(enabled)status.textContent='Inicie sesión con la cuenta ficticia QA.';
  render();
  return async()=>{unmounted=true;await finish();root.replaceChildren();};
}
